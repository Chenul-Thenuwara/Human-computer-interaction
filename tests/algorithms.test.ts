import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/firebase", () => ({ db: {}, auth: {} }));
import { arrangeRoom, findPlace, seatsAround } from "../src/lib/arrange";
import { fitToBudget } from "../src/lib/budget-fit";
import { applySavings, planForBudget } from "../src/lib/budget-plan";
import { checkRoom, distances, itemShape } from "../src/lib/clearance";
import type { FurnitureItem, RoomData, WallFeature } from "../src/lib/design-context";
import { matchDesigners, toDesigner } from "../src/lib/designers";
import { estimatePiece } from "../src/lib/estimate";
import { fromLibrary, type LibraryFile } from "../src/lib/library";
import { contains, distanceToEdge } from "../src/lib/polygon";
import { starterDesign, type Starter } from "../src/lib/room-sets";
import { roomOutline } from "../src/lib/shape";
import { startingPoint } from "../src/lib/walk";
import { colorDistance, rankSimilar, roomKind, suggestPieces } from "../src/lib/similar";

const starters = JSON.parse(readFileSync("public/library/starters.json", "utf8")) as Starter[];
const library = (JSON.parse(readFileSync("public/library/catalog.json", "utf8")) as LibraryFile).items.map(fromLibrary);
const money = { currency: "US$", rate: 1, building: 1000 };
const piece = (id: string, type: string, x: number, y: number, width: number, depth: number, more: Partial<FurnitureItem> = {}): FurnitureItem =>
  ({ id, name: id, type, width, depth, height: 0.8, color: "#886644", position: { x, y }, ...more }) as FurnitureItem;
const door = (id: string, wall: "front" | "back" | "left" | "right", position: number): WallFeature => ({ id, type: "door", wall, position, width: 0.9, height: 2.1, elevation: 0 });
const roomOf = (width: number, length: number, features: WallFeature[], furniture: FurnitureItem[], name = "Room"): RoomData =>
  ({ id: "r", name, room: { width, length, height: 2.7, wallColor: "#ffffff", floorColor: "#aa8866", features }, furniture }) as RoomData;
const texts = (data: RoomData) => checkRoom(data).map(({ text }) => text).join(" ");

describe("space to live", () => {
  it("measures distances exactly", () => {
    const [columns, rows] = [23, 17], blocked = new Uint8Array(columns * rows);
    [[2, 3], [20, 15], [11, 0], [11, 1], [5, 12]].forEach(([x, y]) => { blocked[y * columns + x] = 1; });
    const found = distances(blocked, columns, rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      let nearest = Infinity;
      blocked.forEach((cell, i) => { if (cell) nearest = Math.min(nearest, Math.hypot(x - (i % columns), y - Math.floor(i / columns))); });
      expect(found[y * columns + x]).toBeCloseTo(nearest, 9);
    }
  });
  it("is happy with a room that works", () => expect(checkRoom(roomOf(4, 4, [door("a", "front", 1)], [piece("Sofa", "sofa", 2, 3.5, 2, 0.9, { rotation: 180 })]))).toEqual([]));
  it("sees what stops a door", () => expect(texts(roomOf(4, 4, [door("a", "front", 1)], [piece("Dresser", "dresser", 1.1, 0.5, 0.8, 0.4)]))).toContain("The door can't open fully. Dresser"));
  it.each([[0.4, "only 40 cm wide. Nobody fits"], [0.65, "only 65 cm wide. 75 cm is better"], [0, "There is no way through"]] as const)("finds a gap of %s m between two doors", (gap, words) => {
    // A long table across the room leaves one gap, at the right
    const table = piece("Table", "dining-table", (4 - gap) / 2, 2.5, 4 - gap, 0.6);
    const text = texts(roomOf(4, 5, [door("a", "front", 1), door("b", "back", 1)], [table]));
    expect(text.replace(/3[5-9] cm|4[0-4] cm/, "40 cm").replace(/6[1-9] cm/, "65 cm")).toContain(words);
  });
  it("accepts a gap that is wide enough", () => expect(texts(roomOf(4, 5, [door("a", "front", 1), door("b", "back", 1)], [piece("Table", "dining-table", 1.55, 2.5, 3.1, 0.6)]))).toBe(""));
  it("notices pieces in each other, and wardrobes that can't open", () => {
    const text = texts(roomOf(4, 4, [door("a", "front", 0.6)], [piece("Bed", "bed", 3, 2, 1.6, 2), piece("Wardrobe", "wardrobe", 1.6, 2.2, 1.4, 0.6, { rotation: 270 }), piece("Chest", "cabinet", 3.2, 2.2, 1, 0.5)]));
    expect(text).toContain("Bed and Chest stand in each other.");
    expect(text).toContain("Wardrobe needs 60 cm of free space in front, where Bed stands.");
  });
  it("says once that a blocked door cuts everything off", () => {
    const data = roomOf(4, 4, [door("a", "front", 0.6)], [piece("Cabinet", "cabinet", 1, 0.6, 2, 1), piece("Bed", "bed", 3, 2.9, 1.6, 2), piece("Desk", "desk", 0.7, 3.5, 1.2, 0.6, { rotation: 180 }), piece("Shelf", "cabinet", 0.2, 2.2, 0.8, 0.3, { rotation: 270 })]);
    expect(checkRoom(data).filter(({ text }) => /reached|get to/.test(text))).toHaveLength(1);
  });
  it("never starts a walk inside a wardrobe", () => {
    const data = roomOf(4, 4, [door("a", "front", 1)], [piece("Wardrobe", "wardrobe", 3.4, 3.4, 1.2, 1.2)]), { x, z } = startingPoint(data);
    expect(contains(itemShape(data.furniture[0]), { x, y: z })).toBe(false);
    expect(x > 0.3 && x < 3.7 && z > 0.3 && z < 3.7).toBe(true);
  });
  it("lets chairs under tables and lamps on them", () => expect(texts(roomOf(4, 4, [door("a", "front", 0.6)], [piece("Table", "dining-table", 2, 2.5, 1.6, 0.9), piece("Chair", "dining-chair", 2, 2, 0.5, 0.5), piece("Lamp", "table-lamp", 2, 2.5, 0.3, 0.3, { mount: "top", elevation: 0.8 })]))).toBe(""));
});

describe("arranging", () => {
  it("seats everyone around a table, facing it", () => {
    const seats = seatsAround({ width: 1.8, depth: 0.9 }, Array.from({ length: 8 }, () => ({ width: 0.5, depth: 0.5 })));
    expect(new Set(seats.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`)).size).toBe(8);
    for (const { x, y, rotation } of seats) { const turn = (rotation * Math.PI) / 180; expect(-Math.sin(turn) * -x + Math.cos(turn) * -y).toBeGreaterThan(0.3); }
  });
  it.each(starters.map(starter => [starter.id, starter] as const))("%s stays inside the walls and usable, whatever the seed", (_, starter) => {
    const [data] = starterDesign(starter).rooms;
    for (const seed of [1, 2, 3]) {
      const furniture = arrangeRoom(data, [data], seed);
      expect(furniture.map(({ id, name }) => id + name)).toEqual(data.furniture.map(({ id, name }) => id + name));
      expect(checkRoom({ ...data, furniture }).filter(({ level }) => level === "stop").map(({ text }) => text)).toEqual([]);
      const outline = roomOutline(data.room);
      furniture.filter((item, i) => item !== data.furniture[i] && item.type !== "rug" && (item.mount ?? "floor") === "floor").forEach(item => itemShape(item).forEach(corner => expect(contains(outline, corner) || distanceToEdge(outline, corner) < 0.03, `${item.name} in the wall`).toBe(true)));
    }
    expect(arrangeRoom(data, [data], 5)).toEqual(arrangeRoom(data, [data], 5));
  });
  it("takes lamps along with the table they stand on", () => {
    const data = roomOf(4, 4, [door("a", "front", 0.6)], [piece("Bed", "bed", 2, 2, 1.6, 2), piece("Night", "nightstand", 0.7, 0.7, 0.5, 0.4, { height: 0.5 }), piece("Lamp", "table-lamp", 0.7, 0.7, 0.2, 0.2, { mount: "top", elevation: 0.5 })]);
    const [, night, lamp] = arrangeRoom(data);
    expect(night.position).not.toEqual({ x: 0.7, y: 0.7 });
    expect(lamp.position).toEqual(night.position);
  });
  it("puts new pieces where they belong and leaves the others alone", () => {
    const bed = piece("Bed", "bed", 2.5, 1, 1.6, 2), data = roomOf(5, 4, [door("a", "front", 0.6)], [bed]);
    const night = { ...piece("Night", "nightstand", 0, 0, 0.45, 0.4, { height: 0.5 }) };
    const spot = findPlace(night, data);
    expect(Math.abs(spot.position!.x - 2.5)).toBeLessThan(1.6);
    expect(checkRoom({ ...data, furniture: [bed, { ...night, ...spot }] }).filter(({ level }) => level === "stop")).toEqual([]);
    const lamp = findPlace(piece("Lamp", "table-lamp", 0, 0, 0.2, 0.2, { mount: "top" }), { ...data, furniture: [bed, { ...night, ...spot }] });
    expect(lamp).toMatchObject({ position: spot.position, elevation: 0.5 });
    const art = findPlace(piece("Art", "wall-art", 0, 0, 0.8, 0.04, { mount: "wall", elevation: 1.4 }), roomOf(5, 4, [{ ...door("w", "back", 2.5), type: "window", width: 4.6, elevation: 0.9, height: 1.2 }], []));
    expect(art.position!.y).toBeLessThan(3.9);
  });
});

describe("alike", () => {
  it("knows colours that look close", () => {
    expect(colorDistance("#112233", "#112233")).toBe(0);
    expect(colorDistance("#7a4a2a", "#6e4428")).toBeLessThan(colorDistance("#7a4a2a", "#2a4a7a"));
  });
  it("prefers the same size, colour and style", () => {
    const sofa = piece("Oak Velvet Sofa", "sofa", 0, 0, 2, 0.9, { color: "#224488" });
    const others = [piece("Leather Couch", "sofa", 0, 0, 2, 0.9, { color: "#aa3311" }), piece("Velvet Sofa", "sofa", 0, 0, 2.05, 0.9, { color: "#254a8c" }), piece("Velvet Sofa small", "sofa", 0, 0, 1.1, 0.8, { color: "#224488" }), piece("Bed", "bed", 0, 0, 2, 0.9)];
    expect(rankSimilar(sofa, others).map(({ item }) => item.name)[0]).toBe("Velvet Sofa");
    expect(rankSimilar(sofa, others)).toHaveLength(3);
  });
  it.each([["bedroom", "bedroom"], ["living-room", "living"], ["bathroom", "bathroom"], ["kitchen", "kitchen"]])("recognises the %s without its name", (id, kind) =>
    expect(roomKind({ name: "Room 1", furniture: starters.find(starter => starter.id === id)!.furniture as FurnitureItem[] })).toBe(kind));
  it("believes the name when a room is used for two things", () => expect(roomKind({ name: "Home office", furniture: starters.find(({ id }) => id === "home-office")!.furniture as FurnitureItem[] })).toBe("office"));
  it("suggests what is missing, once each", () => {
    const [bedroom] = starterDesign(starters.find(({ id }) => id === "bedroom")!).rooms;
    const without = { ...bedroom, furniture: bedroom.furniture.filter(({ type }) => type !== "wardrobe" && type !== "bed") };
    expect(suggestPieces(without, library).map(({ type }) => type).slice(0, 2)).toEqual(["bed", "wardrobe"]);
    expect(suggestPieces(roomOf(3, 3, [], []), library)).toEqual([]);
    expect(suggestPieces({ ...without, furniture: [] }, library).filter(({ name }) => /bathroom|kitchen|office/i.test(name))).toEqual([]);
  });
});

describe("budget", () => {
  it("finds the least loss, as trying everything does", () => {
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 40; round++) {
      const rows = Array.from({ length: 4 }, () => Array.from({ length: 4 }, (_, i) => ({ cost: Math.round(next() * 40) * 5, loss: i ? next() : 0 }))), budget = 300;
      let best = Infinity;
      for (let mix = 0; mix < 256; mix++) { const picked = rows.map((row, i) => row[(mix >> (i * 2)) & 3]); if (picked.reduce((sum, { cost }) => sum + cost, 0) <= budget) best = Math.min(best, picked.reduce((sum, { loss }) => sum + loss, 0)); }
      const result = fitToBudget(rows, budget);
      if (!result) { expect(best).toBe(Infinity); continue; }
      expect(result.reduce((sum, choice, i) => sum + rows[i][choice].loss, 0)).toBeCloseTo(best, 6);
    }
  });
  it("brings a room within the budget with look-alikes, and says when it can't", () => {
    const { rooms } = starterDesign(starters.find(({ id }) => id === "living-room")!);
    const cost = (list: RoomData[]) => list.flatMap(({ furniture }) => furniture).reduce((sum, item) => sum + estimatePiece(item, money), 0);
    const now = cost(rooms), plan = planForBudget(rooms, library, money, now * 0.85);
    expect(plan.savings!.length).toBeGreaterThan(0);
    expect(plan.savings!.every(({ from, to }) => from.type === to.type)).toBe(true);
    const after = applySavings(rooms, plan.savings!);
    expect(cost(after)).toBeLessThanOrEqual(now * 0.85 + 0.01);
    expect(cost(after)).toBeCloseTo(plan.total, 4);
    expect(after[0].furniture.map(({ id }) => id)).toEqual(rooms[0].furniture.map(({ id }) => id));
    expect(planForBudget(rooms, library, money, now).savings).toEqual([]);
    expect(planForBudget(rooms, library, money, 1).savings).toBeNull();
  });
});

it("designers who work in the wanted style come first, if they have time", () => {
  const list = [toDesigner("a", { name: "Ann", styles: ["Classic"] }), toDesigner("b", { name: "Ben", styles: ["Modern", "Coastal"] }), toDesigner("c", { name: "Cat", styles: ["Modern"], available: false })];
  expect(matchDesigners(list, "warm modern").map(({ designer, matches }) => [designer.id, matches])).toEqual([["b", ["Modern"]], ["a", []], ["c", ["Modern"]]]);
});

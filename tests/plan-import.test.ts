import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {}, auth: {} }));

import { parseDxf } from "@/lib/plan-import/dxf";
import { IDENTITY, PlanFileError, wallLayers, type PlanDrawing } from "@/lib/plan-import/drawing";
import { findRooms, slant, type FoundPlan } from "@/lib/plan-import/find-rooms";
import { parsePdf } from "@/lib/plan-import/pdf";
import { straighten, upright } from "@/lib/plan-import/straighten";
import { inMetres, toRooms } from "@/lib/plan-import/to-rooms";
import { area, bounds } from "@/lib/polygon";
import type { RoomData } from "@/lib/design-context";
import { floorArea, outlineProblem, roomOutline } from "@/lib/shape";
import { DOORS, ROOMS, toDxf, toPdf, toPicture, WINDOWS } from "./plan-house";

const noPhoto = async () => { throw new Error("no photo here"); };
const find = (drawing: PlanDrawing, metres = drawing.metres!) => { const layers = wallLayers(drawing); return findRooms(inMetres(drawing, metres, slant(drawing.lines.filter(({ layer }) => layers.includes(layer)))), layers); };
const pictureOf = (options: Parameters<typeof toPicture>[0], perMetre = 90): PlanDrawing => ({ lines: [], areas: [], texts: [], marks: [], metres: 1 / perMetre, picture: { ...toPicture({ perMetre, ...options }), place: IDENTITY } });

/** Finds every room of the house and checks each side against its true size. */
function check({ rooms }: FoundPlan, within: number) {
  expect(rooms).toHaveLength(ROOMS.length);
  const size = (corners: { x: number; y: number }[]) => { const { left, top, right, bottom } = bounds(corners); return { width: right - left, length: bottom - top, area: area(corners) }; };
  const known = ROOMS.map(({ corners }) => ({ ...size(corners.map(([x, y]) => ({ x, y }))), corners: corners.length }));
  for (const { corners } of rooms) {
    const own = size(corners), match = known.reduce((best, one) => (Math.abs(one.area - own.area) < Math.abs(best.area - own.area) ? one : best));
    expect(Math.abs(own.width - match.width)).toBeLessThan(within);
    expect(Math.abs(own.length - match.length)).toBeLessThan(within);
    expect(corners).toHaveLength(match.corners);
  }
}
const count = ({ openings }: FoundPlan, kind: string) => openings.filter(opening => opening.kind === kind).length;

describe("CAD drawings", () => {
  it.each([["millimetres", { unit: 0.001, code: 4 }], ["metres", { unit: 1, code: 6 }], ["inches", { unit: 0.0254, code: 1 }], ["no stated unit", { unit: 0.001, code: 0 }], ["a slant", { turn: 17 }], ["everything on one layer", { layers: false }]])(
    "reads every room to the millimetre from a drawing in %s",
    (_, options) => {
      const found = find(parseDxf(toDxf(options)));
      check(found, 0.002);
      expect(count(found, "door")).toBe(DOORS.length);
      expect(count(found, "window")).toBe(WINDOWS.length);
      expect(found.rooms.map(({ name }) => name).sort()).toEqual(ROOMS.map(({ name }) => name).sort());
    },
  );
  it("explains files it can't read", () => {
    expect(() => parseDxf("AC1027 something")).toThrow(/DWG/);
    expect(() => parseDxf("AutoCAD Binary DXF\r\n")).toThrow(/binary/);
    expect(() => parseDxf("hello\nworld")).toThrow(PlanFileError);
  });
  it("places blocks, bulges and mirrored parts", () => {
    const pairs = [0, "SECTION", 2, "BLOCKS", 0, "BLOCK", 2, "Window 1200", 10, 0, 20, 0, 0, "LINE", 8, "0", 10, 0, 20, 0, 11, 1.2, 21, 0, 0, "ENDBLK", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES",
      0, "INSERT", 8, "GLASS", 2, "Window 1200", 10, 5, 20, 2, 50, 90, 41, 2, 0, "LWPOLYLINE", 8, "W", 70, 0, 10, 0, 20, 0, 42, 1, 10, 2, 20, 0, 0, "ENDSEC"];
    const { lines, marks } = parseDxf(pairs.join("\n"));
    expect(marks[0].kind).toBe("window");
    expect(marks[0].to.x).toBeCloseTo(5);
    expect(marks[0].to.y).toBeCloseTo(-4.4);
    // Half a circle below the line, which is above it once turned over
    const low = Math.max(...lines.filter(({ curve }) => curve).map(({ a }) => a.y));
    expect(low).toBeCloseTo(1);
  });
});

describe("PDF drawings", () => {
  it.each([["lines", {}], ["packed lines", { packed: true }], ["filled walls", { filled: true, packed: true }]])("reads every room from %s", async (_, options) => {
    const drawing = await parsePdf(toPdf(options), noPhoto);
    // One point of paper at 1:100
    const found = find(drawing, (0.0254 / 72) * 100);
    check(found, 0.005);
    expect(count(found, "door")).toBe(DOORS.length);
    expect(count(found, "window")).toBe(WINDOWS.length);
  });
  it("brings back a home from this app's own printed plan", async () => {
    const drawing = await parsePdf(new Uint8Array(readFileSync("tests/fixtures/printed-cottage.pdf")), noPhoto);
    const { rooms, openings } = find(drawing, (0.0254 / 72) * 75);
    let next = 0;
    const back = toRooms(rooms, openings, { height: 2.7, level: 0, at: { x: 0, z: 0 }, newId: () => `id${next++}` });
    const real = (JSON.parse(readFileSync("public/library/examples/country-cottage.json", "utf8")) as { rooms: RoomData[] }).rooms.filter(({ room }) => !room.level);
    const sizes = (list: RoomData[]) => list.map(({ room }) => [room.width, room.length, floorArea(room)].map(value => value.toFixed(1)).join(" ")).sort();
    expect(sizes(back)).toEqual(sizes(real));
    const count = (list: RoomData[], type: string) => list.flatMap(({ room }) => room.features ?? []).filter(feature => feature.type === type).length;
    for (const type of ["door", "window", "opening"]) expect(count(back, type)).toBe(count(real, type));
  });
  it("explains files it can't read", async () => {
    await expect(parsePdf(new TextEncoder().encode("not a pdf"), noPhoto)).rejects.toThrow(PlanFileError);
    await expect(parsePdf(new TextEncoder().encode("%PDF-1.4\ntrailer << /Encrypt 5 0 R >>"), noPhoto)).rejects.toThrow(/protected/);
  });
});

describe("scans and photos", () => {
  it.each([["filled walls and a shadow", {}, 90], ["walls drawn as two lines", { filled: false }, 90], ["few pixels", { shadow: false }, 45]])("reads every room within 5 cm from %s", (_, options, perMetre) => {
    const found = find(pictureOf(options, perMetre));
    check(found, 0.05);
    expect(count(found, "door")).toBe(DOORS.length);
  });
});

describe("photos taken at an angle", () => {
  it("straightens them from four corners of a known rectangle", () => {
    const flat = toPicture({ perMetre: 90 });
    // Where a dot of the photo looks on the flat plan, and the way back
    const [a, b, c, d, e, f, g, h] = [1.08, 0.06, -60, -0.05, 1.1, -10, 0.00009, 0.00006];
    const onPlan = (x: number, y: number) => { const w = g * x + h * y + 1; return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]; };
    const inPhoto = (x: number, y: number) => {
      const [m, n, o, p] = [a - g * x, b - h * x, d - g * y, e - h * y], size = m * p - n * o;
      return { x: ((x - c) * p - n * (y - f)) / size, y: (m * (y - f) - (x - c) * o) / size };
    };
    const width = 1400, height = 1200, grey = new Uint8Array(width * height).fill(120);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const [u, v] = onPlan(x, y).map(Math.floor); if (u >= 0 && v >= 0 && u < flat.width && v < flat.height) grey[y * width + x] = flat.grey[v * flat.width + u]; }
    const corners = [[1, 1], [13, 1], [13, 10], [1, 10]].map(([x, y]) => inPhoto(x * 90, y * 90));
    const straight = straighten({ width, height, grey, place: IDENTITY }, corners, { width: 12, length: 9 })!;
    check(find(straight), 0.06);
  });
  it("turns pages that were scanned on their side", () => {
    // Three dots wide and two high, a quarter turn clockwise
    const turned = upright({ width: 3, height: 2, grey: Uint8Array.from([1, 2, 3, 4, 5, 6]), place: [0, 1, -1, 0, 2, 0] });
    expect([turned.width, turned.height, ...turned.grey]).toEqual([2, 3, 4, 1, 5, 2, 6, 3]);
  });
});

describe("rooms for a design", () => {
  const found = find(parseDxf(toDxf()));
  let next = 0;
  const rooms = toRooms(found.rooms, found.openings, { height: 2.6, level: 0, at: { x: 2, z: 3 }, newId: () => `id${next++}` });
  const named = (name: string) => rooms.find(room => room.name === name)!.room;

  it("meets in the middle of shared walls and measures outside walls to their inside face", () => {
    // From the inside face at 6.4 less half a wall of 10 cm, to the inside face at 11.7
    expect(named("Kitchen")).toMatchObject({ width: 5.35, length: 3.75, height: 2.6, position: { x: 8.05, z: 3 } });
    expect(named("Hall").position!.z).toBeCloseTo(named("Kitchen").position!.z + named("Kitchen").length, 5);
    expect(named("Kitchen").wallThickness).toBe(0.3);
    expect(named("Kitchen").wallThicknesses).toEqual({ back: 0.1, left: 0.1 });
  });
  it("keeps shapes that can be built, with doors and windows in their walls", () => {
    for (const { room } of rooms) expect(outlineProblem(roomOutline(room))).toBeNull();
    expect(named("Living room").outline).toHaveLength(6);
    const features = rooms.flatMap(({ room }) => room.features ?? []);
    expect(features.filter(({ type }) => type === "door")).toHaveLength(DOORS.length);
    expect(features.filter(({ type }) => type === "window")).toHaveLength(WINDOWS.length);
    expect(named("Hall").features?.find(({ wall }) => wall === "right")?.width).toBeCloseTo(0.9, 1);
  });
});

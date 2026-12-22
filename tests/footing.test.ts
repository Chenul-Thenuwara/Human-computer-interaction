import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Design } from "../src/lib/design-context";
import { buildWorld, levelAt, liftStops, stepTo, type World } from "../src/lib/footing";
import { levelOf } from "../src/lib/levels";
import { normalizeDesign } from "../src/lib/normalize-design";
import { innerPoint } from "../src/lib/polygon";
import { footprint } from "../src/lib/shape";
import { startingPoint } from "../src/lib/walk";

// Walking a whole apartment building takes a while on a busy computer
vi.setConfig({ testTimeout: 30_000 });

const open = (file: string): Design => normalizeDesign({ ...JSON.parse(readFileSync(`public/library/examples/${file}.json`, "utf8")), id: file, customerName: "", createdAt: "", updatedAt: "" });

/** Every spot someone can walk to from the first room, close to the building. */
function reach(world: World, from: { x: number; z: number }, lifts: boolean) {
  const size = 0.2;
  const key = (x: number, y: number, z: number) => `${Math.round(x / size)},${Math.round(y / 0.5)},${Math.round(z / size)}`;
  const corners = world.rooms.flatMap(({ room }) => footprint(room));
  const [left, right] = [Math.min(...corners.map(c => c.x)) - 1, Math.max(...corners.map(c => c.x)) + 1];
  const [top, bottom] = [Math.min(...corners.map(c => c.y)) - 1, Math.max(...corners.map(c => c.y)) + 1];
  const seen = new Map([[key(from.x, 0, from.z), { x: from.x, y: 0, z: from.z }]]);
  const queue = [...seen.values()];
  for (let spot = queue.pop(); spot; spot = queue.pop()) {
    const visit = (x: number, y: number | null, z: number) => {
      if (y === null || x < left || x > right || z < top || z > bottom || seen.has(key(x, y, z))) return;
      seen.set(key(x, y, z), { x, y, z });
      queue.push({ x, y, z });
    };
    for (const [dx, dz] of [[size, 0], [-size, 0], [0, size], [0, -size]]) visit(spot.x + dx, stepTo(world, spot.y, spot.x + dx, spot.z + dz), spot.z + dz);
    if (lifts) for (const stop of liftStops(world, levelAt(world, spot.y), spot.x, spot.z)) visit(spot.x, world.bases[stop], spot.z);
  }
  return [...seen.values()];
}

/** Rooms nobody can walk into. */
function cutOff(design: Design, lifts: boolean) {
  const world = buildWorld(design.rooms, design.outdoor);
  const spots = reach(world, startingPoint(design.rooms[0]), lifts);
  return design.rooms.filter(({ room }) => {
    const middle = innerPoint(footprint(room));
    return !spots.some(spot => Math.abs(spot.y - world.bases[levelOf(room)]) < 0.2 && Math.hypot(spot.x - middle.x, spot.z - middle.y) < 0.6);
  }).map(({ name, room }) => `${levelOf(room)} ${name}`);
}

describe("walking through the example homes", { timeout: 20000 }, () => {
  it.each(["modern-house", "country-cottage", "courtyard-villa", "lake-cabin"])("reaches every room of %s on foot", home => expect(cutOff(open(home), false)).toEqual([]));
  it("reaches every room of the apartments by the stairs", () => expect(cutOff(open("apartment-building"), false)).toEqual([]));
  it("reaches every room of the apartments by the lift alone", () => {
    const design = open("apartment-building");
    design.outdoor = design.outdoor!.filter(item => !(item.kind === "structure" && item.style === "stairs"));
    expect(cutOff(design, true)).toEqual([]);
  });
});

describe("stairs and lifts", () => {
  const room = (id: string, level?: number) => ({ id, name: id, furniture: [], room: { width: 5, length: 6, height: 2.75, wallColor: "#fff", floorColor: "#fff", ...(level && { level }) } });
  const stairs = { id: "s", kind: "structure" as const, name: "Stairs", style: "stairs" as const, x: 1, z: 1, width: 1, length: 4, height: 3, turn: 0, color: "#fff" };
  const world = buildWorld([room("low"), room("high", 1)], [stairs]);

  it("climbs step by step towards the top of the plan", () => {
    let feet = 0;
    for (let z = 5.1; z > 0.8; z -= 0.1) feet = stepTo(world, feet, 1.5, z) ?? feet;
    expect(feet).toBe(3);
    expect(levelAt(world, feet)).toBe(1);
  });

  it("doesn't let you fall down the stairwell or walk through the stairs", () => {
    expect(stepTo(world, 3, 1.5, 4.5)).toBeNull();
    expect(stepTo(world, 0, 1.5, 3)).toBeNull();
    expect(stepTo(world, 0, 1.5, 1.2)).toBe(0);
  });

  it("doesn't let you walk out into the air upstairs", () => expect(stepTo(world, 3, 8, 3)).toBeNull());
});

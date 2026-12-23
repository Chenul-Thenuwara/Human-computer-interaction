import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/firebase", () => ({ db: {}, auth: {} }));
import type { Design } from "../src/lib/design-context";
import { rotatedFootprint } from "../src/lib/geometry";
import { copyDesign } from "../src/lib/new-design";
import { fitSet, refit, starterDesign, starterSet, type Starter } from "../src/lib/room-sets";
import { MAX_VERSIONS, surplus, type Version } from "../src/lib/versions";

const starters = JSON.parse(readFileSync("public/library/starters.json", "utf8")) as Starter[];
const models = new Set((JSON.parse(readFileSync("public/library/catalog.json", "utf8")).items as string[][]).map(([id]) => `library:${id}`));

describe("furnished rooms", () => {
  it("keep their distance to the walls in a bigger room", () => {
    expect(refit(0.5, 4, 6)).toBe(0.5);
    expect(refit(3.5, 4, 6)).toBe(5.5);
    expect(refit(2, 4, 6)).toBe(3);
  });
  it.each(starters.map(starter => [starter.id, starter] as const))("%s fits other rooms, and has a picture and real models", (id, starter) => {
    expect(readFileSync(`public/library/starters/${id}.webp`).length).toBeGreaterThan(10_000);
    expect(starter.furniture.filter(({ catalogId }) => catalogId && !models.has(catalogId))).toEqual([]);
    const room = { ...starter.room, width: 4, length: 4 };
    const placed = fitSet(starterSet(starter), room);
    expect(new Set(placed.map(item => item.id)).size).toBe(starter.furniture.length);
    for (const item of placed) {
      const { width, depth } = rotatedFootprint(item, item.rotation);
      if (width <= 4) expect(Math.abs(item.position!.x - 2) + width / 2).toBeLessThanOrEqual(2.001);
      if (depth <= 4) expect(Math.abs(item.position!.y - 2) + depth / 2).toBeLessThanOrEqual(2.001);
    }
  });
  it("become a design of one room with its own IDs", () => {
    const [a, b] = [starterDesign(starters[0]), starterDesign(starters[0])];
    expect(a.rooms).toHaveLength(1);
    expect(a.rooms[0].furniture[0].id).not.toBe(b.rooms[0].furniture[0].id);
    expect(a.createdAt).toBe(a.updatedAt);
  });
});

it("a copy of a design leaves the customer behind", () => {
  const design = { ...starterDesign(starters[0]), name: "N".repeat(80), customerName: "Maya", requestId: "r", isLocked: true, specialNotes: "Alarm code", customerRooms: ["x"] } as Design;
  const copy = copyDesign(design);
  expect(copy).toMatchObject({ customerName: "", rooms: design.rooms });
  expect(copy.id).not.toBe(design.id);
  expect(copy.name.length).toBeLessThanOrEqual(80);
  expect(copy.requestId ?? copy.isLocked ?? copy.specialNotes ?? copy.customerRooms).toBeUndefined();
});

it("old versions make room, but never the ones a person kept or offers", () => {
  const version = (n: number, more: Partial<Version> = {}): Version => ({ id: `v${n}`, name: "", savedAt: new Date(n * 1000).toISOString(), rooms: [], ...more });
  const list = [...Array.from({ length: MAX_VERSIONS }, (_, n) => version(n, { auto: true })), version(99), version(98, { auto: true, shown: true })];
  expect(surplus(list).map(({ id }) => id).sort()).toEqual(["v0", "v1", "v2"]);
  expect(surplus([version(1, { auto: true })])).toEqual([]);
});

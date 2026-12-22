import { describe, expect, it } from "vitest";
import type { Room, RoomData, WallFeature } from "../src/lib/design-context";
import { buildWalls, fitFeature, newFeature, wallPieces } from "../src/lib/walls";

const room = (id: string, changes: Partial<Room> = {}): RoomData => ({
  id, name: id, furniture: [],
  room: { width: 5, length: 4, height: 2.5, wallColor: "#fff", floorColor: "#fff", position: { x: 0, z: 0 }, ...changes },
});
const door: WallFeature = { id: "d", type: "door", wall: "right", position: 1, width: 1, height: 2, elevation: 0 };
const area = (pieces: ReturnType<typeof wallPieces>) =>
  pieces.reduce((sum, p) => sum + (p.end - p.start) * (p.top - p.bottom), 0);

describe("buildWalls", () => {
  it("builds outside walls around the room and fills the corners", () => {
    const a = room("a", { wallThickness: 0.2, wallThicknesses: { left: 0.4 } });
    const walls = buildWalls(a, [a]);
    expect(walls.left).toMatchObject({ depth: 0.4, shared: false, extendStart: 0 });
    expect(walls.front).toMatchObject({ depth: 0.2, extendStart: 0.4, extendEnd: 0.2 });
  });

  it("splits a shared wall between rooms and cuts a door through both halves", () => {
    const a = room("a", { features: [door], wallThickness: 0.3 });
    const b = room("b", { position: { x: 5, z: 0.5 } });
    const right = buildWalls(a, [a, b]).right;
    const left = buildWalls(b, [a, b]).left;
    expect(right).toMatchObject({ shared: true, depth: 0.15 });
    expect(left).toMatchObject({ shared: true, depth: 0.15 });
    expect(right.openings).toHaveLength(1);
    // Room b starts half a metre further down, so the door is half a metre nearer its corner
    expect(left.openings).toEqual([{ start: 0, end: 1, bottom: 0, top: 2 }]);
  });

  it("does not share walls between rooms that are apart or only touch at a corner", () => {
    const a = room("a");
    expect(buildWalls(a, [a, room("b", { position: { x: 6, z: 0 } })]).right.shared).toBe(false);
    expect(buildWalls(a, [a, room("c", { position: { x: 5, z: 4 } })]).right.shared).toBe(false);
  });
});

describe("wallPieces", () => {
  const wallWith = (features: WallFeature[]) => {
    const a = room("a", { features });
    return buildWalls(a, [a]).right;
  };
  it("leaves out exactly the area of the openings", () => {
    const window: WallFeature = { id: "w", type: "window", wall: "right", position: 3, width: 1, height: 1, elevation: 1 };
    expect(area(wallPieces(wallWith([])))).toBeCloseTo(10);
    expect(area(wallPieces(wallWith([door, window])))).toBeCloseTo(10 - 2 - 1);
  });
  it("counts overlapping openings once and copes with full-height ones", () => {
    expect(area(wallPieces(wallWith([door, { ...door, id: "e", position: 1.5 }])))).toBeCloseTo(10 - 3);
    expect(area(wallPieces(wallWith([{ ...door, height: 9 }])))).toBeCloseTo(7.5);
  });
});

it("keeps doors and windows inside the wall", () => {
  expect(fitFeature({ position: 9, width: 1, height: 2, elevation: 1 }, 4, 2.5)).toEqual({ position: 3.5, width: 1, height: 1.5, elevation: 1 });
  expect(fitFeature({ position: 1, width: 6, height: 2, elevation: 0 }, 4, 2.5)).toMatchObject({ position: 2, width: 4 });
});

it("puts new doors and windows where nothing else is", () => {
  const { room: empty } = room("a");
  const first = newFeature(empty, "door");
  expect(first).toMatchObject({ wall: "front", position: 2.5 });
  const second = newFeature({ ...empty, features: [{ ...first, id: "1" }] }, "window");
  expect(second.wall).toBe("front");
  expect(Math.abs(second.position - first.position)).toBeGreaterThanOrEqual((first.width + second.width) / 2);
  const full = { ...first, id: "1", width: 5 };
  expect(newFeature({ ...empty, features: [full] }, "window").wall).toBe("back");
});

import { describe, expect, it } from "vitest";
import type { Design, RoomData } from "../src/lib/design-context";
import { addEmptyFloor, copyFloor, coveredShare, cutOut, levelBase, levelCount, levelOf, removeFloor, roomsOn } from "../src/lib/levels";
import type { OutdoorItem } from "../src/lib/outdoor";

const room = (id: string, x: number, level?: number): RoomData =>
  ({ id, name: id, furniture: [], room: { width: 4, length: 3, height: 2.75, wallColor: "#ffffff", floorColor: "#ffffff", position: { x, z: 0 }, level, features: [{ id: `${id}-door`, type: "door", wall: "back", position: 1, width: 1, height: 2, elevation: 0 }] } });
const outdoor = [
  { id: "drive", kind: "ground", name: "", color: "", surface: "asphalt", x: 0, z: 5, width: 3, length: 5 },
  { id: "balcony", kind: "structure", style: "balcony", name: "", color: "", x: 0, z: 3, width: 3, length: 1, height: 0.2, turn: 0 },
] as OutdoorItem[];
const design: Design = { id: "d", name: "", customerName: "", rooms: [room("a", 0), room("b", 4), room("top", 0, 1)], outdoor, createdAt: "", updatedAt: "" };
let n = 0;
const newId = () => `new-${n++}`;

describe("floors", () => {
  it("copies a floor above itself and moves higher floors up", () => {
    const next = copyFloor(design, 0, 3, newId);
    expect(levelCount(next.rooms)).toBe(5);
    expect([0, 1, 2, 3].map(level => roomsOn(next.rooms, level).length)).toEqual([2, 2, 2, 2]);
    expect(levelOf(next.rooms.find(r => r.id === "top")!.room)).toBe(4);
    const ids = next.rooms.flatMap(r => [r.id, ...(r.room.features ?? []).map(f => f.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    // Balconies repeat, the driveway doesn't
    expect(next.outdoor!.filter(item => item.kind === "ground")).toHaveLength(1);
    expect(next.outdoor!.filter(item => item.kind === "structure").map(levelOf)).toEqual([0, 1, 2, 3]);
  });
  it("adds an empty floor the size of the one below", () => {
    const next = addEmptyFloor(copyFloor({ ...design, rooms: design.rooms.slice(0, 2) }, 0, 1, newId), "Loft", newId);
    expect(next.rooms.at(-1)!.room).toMatchObject({ width: 8, length: 3, level: 2, position: { x: 0, z: 0 } });
  });
  it("removes a floor, keeps the garden and never removes the last one", () => {
    const next = removeFloor(design, 0);
    expect(next.rooms.map(r => [r.id, levelOf(r.room)])).toEqual([["top", 0]]);
    expect(next.outdoor!.map(item => item.id)).toEqual(["drive"]);
    expect(removeFloor(next, 0)).toBe(next);
  });
  it("stacks floors on their slabs and knows what is covered", () => {
    expect(levelBase(design.rooms, 1)).toBeCloseTo(3);
    expect(coveredShare(design.rooms[0], design.rooms)).toBeCloseTo(1);
    expect(coveredShare(design.rooms[1], design.rooms)).toBe(0);
  });
});

it("cuts a stairwell out of a floor", () => {
  const pieces = cutOut({ x: 0, z: 0, width: 4, length: 3 }, [{ x: 1, z: 1, width: 1, length: 1 }]);
  expect(pieces.reduce((sum, p) => sum + p.width * p.length, 0)).toBeCloseTo(11);
  expect(cutOut({ x: 0, z: 0, width: 4, length: 3 }, [{ x: 9, z: 9, width: 1, length: 1 }])).toHaveLength(1);
});

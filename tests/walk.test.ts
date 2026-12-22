import { expect, it } from "vitest";
import type { RoomData } from "../src/lib/design-context";
import { startingPoint, wallBlocks } from "../src/lib/walk";

const make = (id: string, x: number, features: RoomData["room"]["features"] = []): RoomData =>
  ({ id, name: id, furniture: [], room: { width: 4, length: 3, height: 2.7, wallColor: "#ffffff", floorColor: "#ffffff", position: { x, z: 0 }, features } });

it("stops at walls and windows but lets you through doors", () => {
  const rooms = [
    make("a", 0, [{ id: "d", type: "door", wall: "right", position: 1.5, width: 0.9, height: 2.1, elevation: 0 }, { id: "w", type: "window", wall: "front", position: 2, width: 1.2, height: 1.2, elevation: 0.9 }]),
    make("b", 4),
  ];
  const blocks = wallBlocks(rooms);
  const blocked = (x: number, z: number) => blocks.some(b => x > b.left && x < b.right && z > b.top && z < b.bottom);
  expect(blocked(4, 1.5)).toBe(false);
  expect(blocked(4, 0.5)).toBe(true);
  expect(blocked(2, 0)).toBe(true);
  expect(blocked(2, 1.5)).toBe(false);
  const start = startingPoint(rooms[0]);
  expect(blocked(start.x, start.z)).toBe(false);
});

import { describe, expect, it } from "vitest";
import { clampToRoom, isPointOnItem, rotatedFootprint } from "@/lib/geometry";

const room = { width: 5, length: 4 };
const sofa = { width: 2, depth: 1 };

describe("rotatedFootprint", () => {
  it("swaps the sides at 90 degrees", () => {
    const { width, depth } = rotatedFootprint(sofa, 90);
    expect(width).toBeCloseTo(1);
    expect(depth).toBeCloseTo(2);
  });
});

describe("clampToRoom", () => {
  it.each([0, 15, 45, 90, 135, 200, 345])("keeps every corner inside at %i degrees", (rotation) => {
    const radians = (rotation * Math.PI) / 180;
    for (const target of [{ x: -9, y: -9 }, { x: 99, y: 99 }, { x: 0, y: 99 }]) {
      const centre = clampToRoom(target, { ...sofa, rotation }, room);
      for (const [cx, cy] of [[1, 0.5], [1, -0.5], [-1, 0.5], [-1, -0.5]]) {
        const x = centre.x + cx * Math.cos(radians) - cy * Math.sin(radians);
        const y = centre.y + cx * Math.sin(radians) + cy * Math.cos(radians);
        expect(x).toBeGreaterThanOrEqual(-1e-9);
        expect(x).toBeLessThanOrEqual(room.width + 1e-9);
        expect(y).toBeGreaterThanOrEqual(-1e-9);
        expect(y).toBeLessThanOrEqual(room.length + 1e-9);
      }
    }
  });

  it("leaves valid positions alone and centres items that cannot fit", () => {
    expect(clampToRoom({ x: 2, y: 2 }, sofa, room)).toEqual({ x: 2, y: 2 });
    expect(clampToRoom({ x: 0, y: 2 }, { width: 6, depth: 1 }, room).x).toBe(2.5);
  });
});

it("hit tests the rotated shape, not its bounding box", () => {
  expect(isPointOnItem({ x: 0, y: 0.9 }, sofa, 90)).toBe(true);
  expect(isPointOnItem({ x: 0.9, y: 0 }, sofa, 90)).toBe(false);
});

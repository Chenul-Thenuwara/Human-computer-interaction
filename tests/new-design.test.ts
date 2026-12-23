import { describe, expect, it, vi } from "vitest";
import type { FurnitureItem } from "../src/lib/design-context";

vi.mock("../src/lib/firebase", () => ({ db: {} }));
const { newDesign, tryPiece } = await import("../src/lib/new-design");
const { pieceAddress } = await import("../src/lib/find-item");

const piece = (more: Partial<FurnitureItem> = {}): FurnitureItem => ({ id: "library:B07", type: "sofa", name: "Sofa", width: 2, depth: 1, height: 0.8, color: "#aaaaaa", ...more });

describe("trying a piece", () => {
  it("puts it in the middle of the room", () => {
    const { rooms, name } = tryPiece(piece(), false);
    expect(name).toBe("Sofa");
    expect(rooms[0].furniture[0]).toMatchObject({ catalogId: "library:B07", position: { x: 2.5, y: 2 } });
  });
  it("hangs pictures on the wall and makes room for big pieces", () => {
    const { rooms: [{ room, furniture }] } = tryPiece(piece({ width: 6.4, depth: 0.1, mount: "wall" }), false);
    expect(room.width).toBe(9);
    expect(furniture[0].position?.y).toBeCloseTo(0.05);
  });
  it("puts garden pieces in front of the house", () => {
    const { rooms, outdoor } = tryPiece(piece({ type: "tree" }), true);
    expect(rooms[0].furniture).toEqual([]);
    expect(outdoor?.[0]).toMatchObject({ kind: "model", x: 2.5, z: 6 });
  });
});

it("starts a design as not saved yet", () => {
  const design = newDesign({ rooms: [], name: "Copy" });
  expect(design.createdAt).toBe(design.updatedAt);
  expect(design.name).toBe("Copy");
});

it("gives built-in pieces a short address", () => {
  expect(pieceAddress({ id: "library:B07" })).toBe("/gallery/B07");
  expect(pieceAddress({ id: "abc" })).toBe("/gallery/abc");
});

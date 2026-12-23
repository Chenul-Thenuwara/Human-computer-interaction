import { describe, expect, it } from "vitest";
import type { Room, RoomData } from "../src/lib/design-context";
import { clampToRoom } from "../src/lib/geometry";
import { coveredShare } from "../src/lib/levels";
import { settle } from "../src/lib/placement";
import { area, contains, convexPieces, coverWithRects, innerPoint, intersect, offset, overlapArea, rectCorners, subtract, triangulate, type Point } from "../src/lib/polygon";
import { buildShapedRoof, ROOF_STYLES, type RoofStyle } from "../src/lib/roofs";
import { floorArea, outlineProblem, presetOutline, pushWall, reshape, splitWall, stretch, wallLength, wallSides, type Preset } from "../src/lib/shape";
import { isBlocked, startingPoint, wallBlocks } from "../src/lib/walk";
import { buildWalls, newFeature } from "../src/lib/walls";

const size = { width: 6, length: 4 };
const L = presetOutline("l", size)!;
const square = rectCorners({ x: 0, z: 0, width: 4, length: 4 });
const make = (id: string, outline: Point[] | undefined, more: Partial<Room> = {}): RoomData =>
  ({ id, name: id, furniture: [], room: { ...size, height: 2.7, wallColor: "#ffffff", floorColor: "#ffffff", position: { x: 0, z: 0 }, ...(outline && { outline }), ...more } });
const total = (pieces: Point[][]) => pieces.reduce((sum, piece) => sum + area(piece), 0);

describe("polygons", () => {
  it("splits, cuts and covers without losing floor", () => {
    for (const preset of ["l", "t", "u", "cut"] as Preset[]) {
      const shape = presetOutline(preset, size)!;
      expect(total(triangulate(shape)), preset).toBeCloseTo(area(shape));
      expect(contains(shape, innerPoint(shape)), preset).toBe(true);
    }
    expect(area(L)).toBeCloseTo(18);
    // The middle of this one's second wing falls exactly between two of its triangles
    const big = offset(presetOutline("l", { width: 8, length: 8 })!, 0.15);
    expect(coverWithRects(convexPieces(big))).toHaveLength(2);
    expect(overlapArea(coverWithRects(convexPieces(L)).map(rectCorners), convexPieces(L))).toBeGreaterThanOrEqual(18 - 1e-6);
    const hole = rectCorners({ x: 1, z: 1, width: 1, length: 1 });
    expect(total(subtract(square, hole))).toBeCloseTo(15);
    expect(area(intersect(square, hole)!)).toBeCloseTo(1);
  });
  it("moves sides outwards by their own distance", () => {
    expect(area(offset(square, 0.5))).toBeCloseTo(25);
    expect(offset(square, [1, 0, 0, 0])[0]).toEqual({ x: expect.closeTo(0), y: expect.closeTo(-1) });
    expect(area(offset(L, 0.1))).toBeCloseTo(18 + 20 * 0.1 + 4 * 0.01);
  });
});

describe("room shapes", () => {
  it("explains shapes that can't be built", () => {
    expect(outlineProblem(L)).toBeNull();
    expect(outlineProblem([square[0], square[2], square[1], square[3]])).toMatch(/cross/);
    expect(outlineProblem(square.slice(0, 2))).toMatch(/3 corners/);
    expect(outlineProblem(square.map(p => ({ x: p.x / 10, y: p.y / 10 })))).toMatch(/1 m²/);
  });
  it("keeps doors, colours and furniture in place when a room gets corners", () => {
    const room = make("a", undefined, { wallColors: { left: "#111111" }, features: [{ id: "d", type: "door", wall: "left", position: 3, width: 0.9, height: 2.1, elevation: 0 }] });
    const next = reshape({ ...room, furniture: [{ id: "s", type: "sofa", name: "", width: 1, depth: 1, height: 1, color: "", position: { x: 1, y: 3 } }] }, L).room;
    expect(wallSides(next)).toHaveLength(6);
    // The left wall is now the last one, and runs from the bottom up
    expect(next.features![0]).toMatchObject({ wall: "w5", position: 1 });
    expect(next.wallColors).toEqual({ w5: "#111111" });
    const back = reshape({ ...room, room: next }, undefined).room;
    expect(back.outline).toBeUndefined();
    expect(back.features![0]).toMatchObject({ wall: "left", position: 3 });
  });
  it("moves the room's corner without moving what is in it", () => {
    const next = reshape({ ...make("a", L), furniture: [{ id: "s", type: "sofa", name: "", width: 1, depth: 1, height: 1, color: "", position: { x: 1, y: 3 } }] }, L.map(p => (p.x === 0 ? { ...p, x: -1 } : p)), true);
    expect(next.room.position).toEqual({ x: -1, z: 0 });
    expect(next.furniture[0].position).toEqual({ x: 2, y: 3 });
    expect(next.room.width).toBe(7);
  });
  it("pushes one wall, leaving a step beside a wall in line with it", () => {
    expect(area(pushWall(L, 0, 1))).toBeCloseTo(24);
    const stepped = pushWall(splitWall(square, 0), 0, 1);
    expect(stepped).toHaveLength(6);
    expect(area(stepped)).toBeCloseTo(18);
  });
  it("stretches in proportion", () => {
    const room = make("a", L, { features: [{ id: "d", type: "door", wall: "w0", position: 3, width: 0.9, height: 2.1, elevation: 0 }] }).room;
    const next = stretch(room, 12, 4);
    expect(floorArea(next)).toBeCloseTo(36);
    expect(next.features![0].position).toBeCloseTo(6);
  });
});

describe("walls of any shape", () => {
  it("meet at every corner, square or slanted", () => {
    for (const preset of ["l", "t", "u", "cut"] as Preset[]) {
      const { room } = make("a", presetOutline(preset, size));
      const walls = buildWalls(make("a", room.outline), []);
      const outer = offset(room.outline!, 0.15);
      wallSides(room).forEach((side, i) => {
        const { mitre, length } = walls[side];
        const [a, b] = [outer[i], outer[(i + 1) % outer.length]];
        expect(length + mitre!.end.outer - mitre!.start.outer, `${preset} ${side}`).toBeCloseTo(Math.hypot(b.x - a.x, b.y - a.y));
        expect([mitre!.start.inner, mitre!.end.inner]).toEqual([expect.closeTo(0), expect.closeTo(0)]);
      });
    }
  });
  it("share a wall with the room in the corner of the L, and its door", () => {
    const l = make("a", L), inner = make("b", undefined, { width: 3, length: 2, position: { x: 3, z: 2 }, features: [{ id: "d", type: "door", wall: "front", position: 1, width: 0.9, height: 2.1, elevation: 0 }] });
    const rooms = [l, inner];
    const walls = buildWalls(l, rooms);
    expect(wallSides(l.room).filter(side => walls[side].shared)).toEqual(["w2", "w3"]);
    // That wall runs right to left, so the door is measured from its other end
    expect(walls.w2.openings[0]).toMatchObject({ start: expect.closeTo(1.55), end: expect.closeTo(2.45) });
    const blocks = wallBlocks(rooms);
    expect(isBlocked(blocks, 4, 2)).toBe(false);
    expect(isBlocked(blocks, 5.4, 2)).toBe(true);
  });
  it("stop you walking through a slanted wall, and start you inside", () => {
    const room = make("a", presetOutline("cut", size));
    const blocks = wallBlocks([room]);
    expect(isBlocked(blocks, 5.1, 0.6)).toBe(true);
    for (const preset of ["l", "t", "u", "cut"] as Preset[]) {
      const data = make("a", presetOutline(preset, size));
      const { x, z } = startingPoint(data);
      expect(contains(data.room.outline!, { x, y: z }) && !isBlocked(wallBlocks([data]), x, z), preset).toBe(true);
    }
  });
  it("offer a free place for a new door on any wall", () => {
    const { room } = make("a", L);
    expect(newFeature(room, "door")).toMatchObject({ wall: "w0", position: wallLength(room, "w0") / 2 });
  });
});

describe("furniture in shaped rooms", () => {
  const { room } = make("a", L);
  it("stays out of the missing corner", () => {
    const sofa = { width: 2, depth: 1, rotation: 30 };
    const spot = clampToRoom({ x: 5, y: 3 }, sofa, room);
    expect(contains(L, spot)).toBe(true);
    expect(clampToRoom({ x: 1.5, y: 1.5 }, sofa, room)).toEqual({ x: 1.5, y: 1.5 });
  });
  it("hangs pictures on slanted walls", () => {
    const cut = make("a", presetOutline("cut", size)).room;
    const spot = settle({ id: "p", type: "wall-art", name: "", width: 0.6, depth: 0.04, height: 0.5, color: "", mount: "wall" }, { x: 5, y: 0.7 }, cut, []);
    expect(spot.rotation).toBeGreaterThan(0);
    expect(spot.rotation).toBeLessThan(90);
  });
  it("counts only real floor as covered", () => {
    const upstairs = make("b", undefined, { width: 3, length: 2, position: { x: 3, z: 2 }, level: 1 });
    expect(coveredShare(make("a", L), [make("a", L), upstairs])).toBeCloseTo(0);
  });
});

describe("roofs over any shape", () => {
  it("cover the whole room, and only the room, in every style", () => {
    for (const preset of ["l", "u", "cut"] as Preset[]) for (const style of Object.keys(ROOF_STYLES) as RoofStyle[]) {
      if (style === "none") continue;
      const corners = presetOutline(preset, size)!;
      const { covering, walls } = buildShapedRoof({ style, overhang: 0 }, [{ corners, open: corners.map(() => true) }]);
      const faces = covering.map(face => face.map(([x, , y]) => ({ x, y })));
      const label = `${preset} ${style}`;
      expect([...covering, ...walls].flat(2).every(Number.isFinite), label).toBe(true);
      // Every spot in the room has roof above it, and no spot outside does
      for (let x = 0.13; x < 6; x += 0.41) for (let y = 0.17; y < 4; y += 0.37) {
        const roofed = faces.some(face => contains(face, { x, y }));
        if (roofed !== contains(corners, { x, y })) throw new Error(`${label} at ${x},${y}`);
      }
    }
  });
});

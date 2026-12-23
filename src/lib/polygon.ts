/** A point on the plan, in metres. `h` is an optional height that is blended when a shape is cut. */
export interface Point { x: number; y: number; h?: number }
export interface Rect { x: number; z: number; width: number; length: number }

const TINY = 1e-6;
export const rectCorners = ({ x, z, width, length }: Rect): Point[] => [{ x, y: z }, { x: x + width, y: z }, { x: x + width, y: z + length }, { x, y: z + length }];
const next = <T>(list: T[], i: number) => list[(i + 1) % list.length];
const previous = <T>(list: T[], i: number) => list[(i + list.length - 1) % list.length];

/** Area in square metres. Positive when the corners run clockwise on the plan. */
export const signedArea = (shape: Point[]) => shape.reduce((sum, p, i) => sum + p.x * next(shape, i).y - next(shape, i).x * p.y, 0) / 2;
export const area = (shape: Point[]) => Math.abs(signedArea(shape));

export function bounds(shape: Point[]) {
  const xs = shape.map(p => p.x), ys = shape.map(p => p.y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

export function contains(shape: Point[], { x, y }: Point): boolean {
  let inside = false;
  shape.forEach((a, i) => {
    const b = next(shape, i);
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  });
  return inside;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
export const distanceToEdge = (shape: Point[], p: Point) => Math.min(...shape.map((a, i) => distanceToSegment(p, a, next(shape, i))));

const turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** Whether two lines cross somewhere other than at their ends. */
export function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const [one, two, three, four] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)];
  return one * two < -TINY * TINY && three * four < -TINY * TINY;
}

/** Whether no side touches or crosses a side it isn't joined to. */
export function isSimple(shape: Point[]): boolean {
  return shape.every((a, i) => shape.every((c, j) => {
    if (j <= i + 1 || (i === 0 && j === shape.length - 1)) return true;
    const [b, d] = [next(shape, i), next(shape, j)];
    return !crosses(a, b, c, d) && Math.min(distanceToSegment(a, c, d), distanceToSegment(b, c, d), distanceToSegment(c, a, b), distanceToSegment(d, a, b)) > 0.01;
  }));
}

/** The roomiest spot inside a shape: the middle of a rectangle, or the widest part of an L. */
export function innerPoint(shape: Point[]): Point {
  const { left, top, right, bottom } = bounds(shape);
  let best = { x: (left + right) / 2, y: (top + bottom) / 2 };
  let room = contains(shape, best) ? distanceToEdge(shape, best) + 0.05 : -1;
  const steps = 24;
  for (let i = 1; i < steps; i++) for (let j = 1; j < steps; j++) {
    const point = { x: left + ((right - left) * i) / steps, y: top + ((bottom - top) * j) / steps };
    const space = contains(shape, point) ? distanceToEdge(shape, point) : -1;
    if (space > room) [best, room] = [point, space];
  }
  return best;
}

/** Cuts a convex shape along a line. The first part is on the side where `side` is positive. */
function split(shape: Point[], side: (p: Point) => number): [Point[], Point[]] {
  const parts: [Point[], Point[]] = [[], []];
  shape.forEach((a, i) => {
    const b = next(shape, i);
    const [from, to] = [side(a), side(b)];
    if (from >= -TINY) parts[0].push(a);
    if (from <= TINY) parts[1].push(a);
    if ((from > TINY && to < -TINY) || (from < -TINY && to > TINY)) {
      const t = from / (from - to);
      const cut: Point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (a.h !== undefined && b.h !== undefined) cut.h = a.h + (b.h - a.h) * t;
      parts[0].push(cut);
      parts[1].push(cut);
    }
  });
  return parts;
}

const isReal = (shape: Point[]) => shape.length >= 3 && area(shape) > 1e-5;
/** Measures how far a point lies inside a clockwise shape's side. */
const inward = (a: Point, b: Point) => { const length = Math.hypot(b.x - a.x, b.y - a.y) || 1; return (p: Point) => turn(a, b, p) / length; };
const clockwise = (shape: Point[]) => (signedArea(shape) < 0 ? [...shape].reverse() : shape);

/** The part of a convex shape that lies in another one, or null. */
export function intersect(shape: Point[], other: Point[]): Point[] | null {
  const window = clockwise(other);
  let rest = shape;
  for (let i = 0; i < window.length; i++) {
    [rest] = split(rest, inward(window[i], next(window, i)));
    if (!isReal(rest)) return null;
  }
  return rest;
}

/** What is left of a convex shape outside another one, in convex pieces. */
export function subtract(shape: Point[], hole: Point[]): Point[][] {
  if (!intersect(shape, hole)) return [shape];
  const window = clockwise(hole);
  const pieces: Point[][] = [];
  let rest = shape;
  for (let i = 0; i < window.length; i++) {
    const [inside, outside] = split(rest, inward(window[i], next(window, i)));
    if (isReal(outside)) pieces.push(outside);
    rest = inside;
  }
  return pieces;
}
export const subtractAll = (pieces: Point[][], holes: Point[][]) => holes.reduce((left, hole) => left.flatMap(piece => subtract(piece, hole)), pieces);

/** Splits any simple shape into triangles. */
export function triangulate(shape: Point[]): Point[][] {
  const rest = [...clockwise(shape)];
  const triangles: Point[][] = [];
  while (rest.length > 3) {
    const ear = rest.findIndex((b, i) => {
      const [a, c] = [previous(rest, i), next(rest, i)];
      if (turn(a, b, c) <= TINY) return false;
      return !rest.some(p => p !== a && p !== b && p !== c && turn(a, b, p) >= -TINY && turn(b, c, p) >= -TINY && turn(c, a, p) >= -TINY);
    });
    // Corners on a straight line make no ear, so they are simply dropped
    const at = ear >= 0 ? ear : Math.max(0, rest.findIndex((b, i) => Math.abs(turn(previous(rest, i), b, next(rest, i))) <= TINY));
    if (ear >= 0) triangles.push([previous(rest, at), rest[at], next(rest, at)]);
    rest.splice(at, 1);
  }
  if (isReal(rest)) triangles.push(rest);
  return triangles;
}
/** Convex pieces that together make up a shape. */
export const convexPieces = (shape: Point[]) => (shape.length === 4 && shape.every((b, i) => turn(previous(shape, i), b, next(shape, i)) > 0) ? [shape] : triangulate(shape));

export const overlapArea = (a: Point[][], b: Point[][]) => a.reduce((sum, one) => sum + b.reduce((part, two) => { const both = intersect(one, two); return part + (both ? area(both) : 0); }, 0), 0);

/** Moves each side of a clockwise shape outwards by its own distance. Negative moves inwards. */
export function offset(shape: Point[], distances: number | number[]): Point[] {
  const by = (i: number) => (typeof distances === "number" ? distances : distances[i]);
  const lines = shape.map((a, i) => {
    const b = next(shape, i);
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { dx: (b.x - a.x) / length, dy: (b.y - a.y) / length };
  });
  return shape.map((corner, i) => {
    const before = (i + shape.length - 1) % shape.length;
    const [one, two, d1, d2] = [lines[before], lines[i], by(before), by(i)];
    const cross = one.dx * two.dy - one.dy * two.dx;
    // Outwards is to the left of a clockwise side
    if (Math.abs(cross) < 0.05) { const d = Math.max(d1, d2); return { x: corner.x + two.dy * d, y: corner.y - two.dx * d }; }
    return { x: corner.x + (one.dx * d2 - two.dx * d1) / cross, y: corner.y + (one.dy * d2 - two.dy * d1) / cross };
  });
}

/** Whether every side runs straight across or straight down. */
export const isSquare = (shape: Point[]) => shape.every((a, i) => Math.abs(a.x - next(shape, i).x) < 0.005 || Math.abs(a.y - next(shape, i).y) < 0.005);

/** Overlapping rectangles, largest first, that cover an area with only square corners. */
export function coverWithRects(pieces: Point[][], smallest = 0.6): Rect[] {
  const lines = (values: number[]) => [...values].sort((a, b) => a - b).filter((value, i, list) => i === 0 || value - list[i - 1] > 0.01);
  const xs = lines(pieces.flatMap(piece => piece.map(p => p.x)));
  const ys = lines(pieces.flatMap(piece => piece.map(p => p.y)));
  const filled = ys.slice(1).map((bottom, j) => xs.slice(1).map((right, i) =>
    // Two uneven spots, as the middle can lie exactly on the line between two pieces
    [[0.37, 0.41], [0.61, 0.53]].some(([across, down]) => pieces.some(piece => contains(piece, { x: xs[i] + (right - xs[i]) * across, y: ys[j] + (bottom - ys[j]) * down })))));
  const left = new Set(filled.flatMap((row, j) => row.flatMap((full, i) => (full ? [`${i},${j}`] : []))));
  const rects: Rect[] = [];
  while (left.size > 0) {
    let best: { rect: Rect; cells: string[]; size: number } | null = null;
    // Grow downwards from every top row, narrowing to the columns that stay filled
    for (let top = 0; top < filled.length; top++) for (let start = 0; start < xs.length - 1; start++) {
      let width = xs.length - 1 - start;
      for (let row = top; row < filled.length && width > 0; row++) {
        let reach = 0;
        while (reach < width && filled[row][start + reach]) reach++;
        width = reach;
        if (!width) break;
        const rect = { x: xs[start], z: ys[top], width: xs[start + width] - xs[start], length: ys[row + 1] - ys[top] };
        const size = rect.width * rect.length;
        if (best && size <= best.size) continue;
        const cells: string[] = [];
        for (let j = top; j <= row; j++) for (let i = start; i < start + width; i++) if (left.has(`${i},${j}`)) cells.push(`${i},${j}`);
        if (cells.length) best = { rect, cells, size };
      }
    }
    if (!best) break;
    best.cells.forEach(cell => left.delete(cell));
    // Slivers where walls differ in thickness aren't worth a roof of their own
    if (Math.min(best.rect.width, best.rect.length) >= smallest || rects.length === 0) rects.push(best.rect);
  }
  return rects;
}

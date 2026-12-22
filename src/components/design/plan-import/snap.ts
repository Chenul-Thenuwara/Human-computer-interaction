import type { PlanDrawing } from "@/lib/plan-import/drawing";
import type { Point } from "@/lib/polygon";

/** How close counts as on it, in screen pixels */
const REACH = 12;

const nearest = (point: Point, spots: Point[], reach: number): Point | null => {
  let best: Point | null = null, least = reach;
  for (const spot of spots) { const far = Math.hypot(spot.x - point.x, spot.y - point.y); if (far < least) [best, least] = [spot, far]; }
  return best;
};

/** The end of a measured line: on the end of a drawn line, or straight across from its other end. */
export function snapEnd(point: Point, other: Point, { lines }: PlanDrawing, unit: number): Point {
  if (!unit) return point;
  const spot = nearest(point, lines.flatMap(({ a, b, curve }) => (curve ? [] : [a, b])), REACH * unit);
  if (spot) return spot;
  if (Math.abs(point.y - other.y) < 5 * unit) return { x: point.x, y: other.y };
  if (Math.abs(point.x - other.x) < 5 * unit) return { x: other.x, y: point.y };
  return point;
}

/** A corner of a drawn room: on a corner that is there already, or square to the last one. */
export function snapCorner(point: Point, path: Point[], corners: Point[], unit: number): Point {
  const spot = nearest(point, corners, REACH * unit);
  if (spot) return spot;
  const last = path.at(-1), first = path[0];
  if (!last) return point;
  const straight = (a: number, b: number, length: number) => Math.abs(a - b) < Math.max(REACH * unit, length * 0.06);
  const [dx, dy] = [Math.abs(point.x - last.x), Math.abs(point.y - last.y)];
  const out = { ...point };
  if (straight(point.y, last.y, dx)) out.y = last.y; else if (straight(point.x, last.x, dy)) out.x = last.x;
  // Line up with the first corner, so the last wall is straight too
  if (path.length > 1) { if (out.x !== last.x && Math.abs(out.x - first.x) < REACH * unit) out.x = first.x; if (out.y !== last.y && Math.abs(out.y - first.y) < REACH * unit) out.y = first.y; }
  return out;
}

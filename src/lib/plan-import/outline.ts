import { distanceToSegment, type Point } from "../polygon";

/** An endless line: a point on it and its direction, clockwise around the room. */
export interface Side { p: Point; d: Point; length: number }
export interface Guide { a: Point; b: Point }

const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const across = (side: Side, p: Point) => cross(side.d, minus(p, side.p));

/** The fewest corners that stay within `tolerance` of a closed path. */
export function simplify(path: Point[], tolerance: number): Point[] {
  const reduce = (from: number, to: number): Point[] => {
    let far = tolerance, at = -1;
    for (let i = from + 1; i < to; i++) { const away = distanceToSegment(path[i % path.length], path[from], path[to % path.length]); if (away > far) [far, at] = [away, i]; }
    return at < 0 ? [path[from]] : [...reduce(from, at), ...reduce(at, to)];
  };
  // Two corners that are surely real: the outermost ones
  const sum = path.map(({ x, y }) => x + y);
  const first = sum.indexOf(Math.min(...sum)), second = sum.indexOf(Math.max(...sum));
  if (first === second) return path;
  const turned = [...path.slice(first), ...path.slice(0, first)];
  path = turned;
  const middle = (second - first + turned.length) % turned.length;
  return [...reduce(0, middle), ...reduce(middle, turned.length)];
}

/** Straight sides through a pixelled path. Nearly level or upright ones become exactly so. */
export function sidesOf(path: Point[], corners: Point[]): Side[] {
  const at = corners.map(corner => path.findIndex(p => p.x === corner.x && p.y === corner.y));
  return corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const v = minus(b, a), length = Math.hypot(v.x, v.y);
    const level = Math.abs(v.y) < length * 0.14, upright = Math.abs(v.x) < length * 0.14;
    if (!level && !upright) return { p: a, d: { x: v.x / length, y: v.y / length }, length };
    // Where most of this stretch runs
    const weights = new Map<number, number>();
    for (let j = at[i]; j !== at[(i + 1) % at.length]; j = (j + 1) % path.length) {
      const [p, q] = [path[j], path[(j + 1) % path.length]], run = level ? Math.abs(q.x - p.x) : Math.abs(q.y - p.y);
      const where = level ? p.y : p.x;
      if (run) weights.set(where, (weights.get(where) ?? 0) + run);
    }
    const [where] = [...weights].reduce((most, one) => (one[1] > most[1] ? one : most), [level ? a.y : a.x, 0]);
    return level ? { p: { x: a.x, y: where }, d: { x: Math.sign(v.x), y: 0 }, length } : { p: { x: where, y: a.y }, d: { x: 0, y: Math.sign(v.y) }, length };
  });
}

/** Where neighbouring sides meet. Parallel ones are joined by a step at `near`. */
export function cornersOf(sides: Side[], near: Point[]): Point[] {
  return sides.flatMap((side, i) => {
    const before = sides[(i + sides.length - 1) % sides.length];
    const slope = cross(before.d, side.d);
    if (Math.abs(slope) > 0.1) { const t = cross(minus(side.p, before.p), side.d) / slope; return [{ x: before.p.x + before.d.x * t, y: before.p.y + before.d.y * t }]; }
    const onto = (line: Side) => { const t = dot(minus(near[i], line.p), line.d); return { x: line.p.x + line.d.x * t, y: line.p.y + line.d.y * t }; };
    return Math.abs(across(before, side.p)) < 0.005 ? [] : [onto(before), onto(side)];
  });
}

/** Takes out steps and nicks shorter than `smallest`, such as door frames. */
export function withoutNicks(corners: Point[], smallest: number): Point[] {
  let list = corners;
  while (list.length > 4) {
    const size = (i: number) => { const v = minus(list[(i + 1) % list.length], list[i]); return Math.hypot(v.x, v.y); };
    const lengths = list.map((_, i) => size(i)), n = list.length;
    const i = lengths.indexOf(Math.min(...lengths));
    if (lengths[i] >= smallest) return list;
    const [before, a, b, after] = [list[(i + n - 1) % n], list[i], list[(i + 1) % n], list[(i + 2) % n]];
    const [one, two] = [minus(a, before), minus(after, b)];
    const slope = cross(one, two) / (Math.hypot(one.x, one.y) * Math.hypot(two.x, two.y) || 1);
    const drop = new Map<number, Point[]>();
    if (Math.abs(slope) < 0.1) {
      // A step: the shorter side moves into line with the longer one
      const keepBefore = Math.hypot(one.x, one.y) >= Math.hypot(two.x, two.y);
      const [from, dir, moved] = keepBefore ? [a, one, after] : [b, two, before];
      const t = dot(minus(moved, from), dir) / (dot(dir, dir) || 1);
      const onto = { x: from.x + dir.x * t, y: from.y + dir.y * t };
      drop.set(i, []).set((i + 1) % n, []).set((keepBefore ? i + 2 : i + n - 1) % n, [onto]);
    } else {
      const t = cross(minus(b, a), two) / cross(one, two);
      drop.set(i, [{ x: a.x + one.x * t, y: a.y + one.y * t }]).set((i + 1) % n, []);
    }
    list = list.flatMap((corner, j) => drop.get(j) ?? [corner]);
  }
  return list;
}

/** Moves each side onto the line that was really drawn there, so sizes are exact and not to the nearest square. */
export function snapToLines(corners: Point[], guides: Guide[], reach: number): Point[] {
  const sides = corners.map((a, i): Side => { const v = minus(corners[(i + 1) % corners.length], a), length = Math.hypot(v.x, v.y) || 1e-6; return { p: a, d: { x: v.x / length, y: v.y / length }, length }; });
  const snapped = sides.map(side => {
    let best = side, most = 0;
    for (const { a, b } of guides) {
      const v = minus(b, a), length = Math.hypot(v.x, v.y);
      if (length < 0.05 || Math.abs(cross(side.d, v)) > length * 0.03) continue;
      const [t1, t2] = [dot(minus(a, side.p), side.d), dot(minus(b, side.p), side.d)];
      const shared = Math.min(side.length, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2));
      const away = Math.abs(across(side, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
      if (shared < Math.min(0.15, side.length * 0.5) || away > reach) continue;
      const score = shared / side.length - (away / reach) * 0.7 + 1;
      if (score > most) { const way = dot(v, side.d) < 0 ? -1 : 1; [best, most] = [{ p: a, d: { x: (v.x / length) * way, y: (v.y / length) * way }, length: side.length }, score]; }
    }
    return best;
  });
  const moved = cornersOf(snapped, corners);
  // A corner that jumped away means the lines didn't fit after all
  return moved.length === corners.length && moved.every((p, i) => Math.hypot(p.x - corners[i].x, p.y - corners[i].y) < reach * 3) ? moved : corners;
}

/** A plan cut into small squares. Every list has one number per square, row by row. */
export interface Size { cols: number; rows: number }
export type Mask = Uint8Array;

/** For every square, whether the square of `radius` around it is touched by the mask (grow) or full (shrink). */
function sweep(mask: Mask, { cols, rows }: Size, radius: number, grow: boolean): Mask {
  if (radius < 1) return mask.slice();
  const pass = (from: Mask, length: number, count: number, step: number, stride: number) => {
    const out = new Uint8Array(from.length);
    for (let line = 0; line < count; line++) {
      let filled = 0;
      const at = (i: number) => from[line * stride + i * step];
      for (let i = 0; i < Math.min(radius, length); i++) filled += at(i);
      for (let i = 0; i < length; i++) {
        if (i + radius < length) filled += at(i + radius);
        if (i - radius - 1 >= 0) filled -= at(i - radius - 1);
        const size = Math.min(length - 1, i + radius) - Math.max(0, i - radius) + 1;
        out[line * stride + i * step] = (grow ? filled > 0 : filled === size) ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(mask, cols, rows, 1, cols), rows, cols, cols, 1);
}
export const grow = (mask: Mask, size: Size, radius: number) => sweep(mask, size, radius, true);
export const shrink = (mask: Mask, size: Size, radius: number) => sweep(mask, size, radius, false);
/** Drops everything thinner than twice the radius. */
export const dropThin = (mask: Mask, size: Size, radius: number) => grow(shrink(mask, size, radius), size, radius);
/** Fills gaps narrower than twice the radius. */
export const fillThin = (mask: Mask, size: Size, radius: number) => shrink(grow(mask, size, radius), size, radius);

/** Numbers the connected parts of a mask from 1. */
export function parts(mask: Mask, { cols, rows }: Size, corners = false): { label: Int32Array; count: number } {
  const label = new Int32Array(mask.length), stack: number[] = [];
  let count = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    label[start] = ++count;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop()!, x = at % cols, y = (at - x) / cols;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!corners && dx && dy) || x + dx < 0 || x + dx >= cols || y + dy < 0 || y + dy >= rows) continue;
        const next = at + dy * cols + dx;
        if (mask[next] && !label[next]) { label[next] = count; stack.push(next); }
      }
    }
  }
  return { label, count };
}

/** How far every square of a mask is from the nearest one outside it, in squares. */
export function depth(mask: Mask, { cols, rows }: Size): Float32Array {
  const far = new Float32Array(mask.length);
  const D = Math.SQRT2;
  const look = (at: number, inside: boolean, away: number) => { const other = inside ? far[at + away] : 0; return other; };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const at = y * cols + x;
    if (mask[at]) far[at] = Math.min(look(at, x > 0, -1) + 1, look(at, y > 0, -cols) + 1, look(at, x > 0 && y > 0, -cols - 1) + D, look(at, x < cols - 1 && y > 0, -cols + 1) + D);
  }
  for (let y = rows - 1; y >= 0; y--) for (let x = cols - 1; x >= 0; x--) {
    const at = y * cols + x;
    if (mask[at]) far[at] = Math.min(far[at], look(at, x < cols - 1, 1) + 1, look(at, y < rows - 1, cols) + 1, look(at, x < cols - 1 && y < rows - 1, cols + 1) + D, look(at, x > 0 && y < rows - 1, cols - 1) + D);
  }
  return far;
}

export interface Box { x0: number; y0: number; x1: number; y1: number }
export function boxes(label: Int32Array, count: number, { cols }: Size): (Box & { size: number })[] {
  const list = Array.from({ length: count + 1 }, () => ({ x0: Infinity, y0: Infinity, x1: -1, y1: -1, size: 0 }));
  label.forEach((part, at) => {
    if (!part) return;
    const x = at % cols, y = (at - x) / cols, box = list[part];
    if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x; if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y;
    box.size++;
  });
  return list;
}

/** Walks clockwise around a mask's largest part, along the edges of its squares. */
export function outlineOf(mask: Mask, size: Size): { x: number; y: number }[] {
  const { label, count } = parts(mask, size);
  if (!count) return [];
  const all = boxes(label, count, size);
  const best = all.reduce((most, box, i) => (box.size > all[most].size ? i : most), 1);
  const { cols, rows } = size;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && label[y * cols + x] === best;
  const { y0: y, x0, x1 } = all[best];
  let x = x0; while (x <= x1 && !inside(x, y)) x++;
  const start = { x, y }, points: { x: number; y: number }[] = [];
  let at = start, dir = 0;
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  // The squares ahead on the left and right of someone standing on a corner
  const LEFT = [[0, -1], [0, 0], [-1, 0], [-1, -1]], RIGHT = [[0, 0], [-1, 0], [-1, -1], [0, -1]];
  do {
    const left = inside(at.x + LEFT[dir][0], at.y + LEFT[dir][1]), right = inside(at.x + RIGHT[dir][0], at.y + RIGHT[dir][1]);
    const turn = !right ? 1 : left ? 3 : 0;
    if (turn) { points.push(at); dir = (dir + turn) % 4; if (!right) continue; }
    at = { x: at.x + DIRS[dir][0], y: at.y + DIRS[dir][1] };
  } while (at.x !== start.x || at.y !== start.y || points.length < 3);
  // The walk set off along the first side, so its corner is still missing
  return [start, ...points];
}

import type { Point } from "../polygon";
import { apply, type Matrix, type PlanDrawing, type PlanPicture } from "./drawing";

/** Pictures larger than this only cost time */
const MOST_PIXELS = 6_000_000;
/** Space kept around the marked corners, in metres */
const AROUND = 0.8;

const invert = ([a, b, c, d, e, f]: Matrix): Matrix => { const size = a * d - b * c; return [d / size, -b / size, -c / size, a / size, (c * f - d * e) / size, (b * e - a * f) / size]; };

/** Pages can hold their scan on its side or upside down. Gives the same picture with upright, square pixels. */
export function upright(picture: PlanPicture): PlanPicture {
  const { width, height, grey, place } = picture, [a, b, c, d] = place;
  if (Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6 && a > 0 && d > 0 && Math.abs(a / d - 1) < 0.002) return picture;
  const corners = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => apply(place, { x, y }));
  const left = Math.min(...corners.map(p => p.x)), top = Math.min(...corners.map(p => p.y)), pixel = Math.min(Math.hypot(a, b), Math.hypot(c, d));
  const cols = Math.max(1, Math.round((Math.max(...corners.map(p => p.x)) - left) / pixel)), rows = Math.max(1, Math.round((Math.max(...corners.map(p => p.y)) - top) / pixel));
  const back = invert(place), out = new Uint8Array(cols * rows).fill(255);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const from = apply(back, { x: left + (x + 0.5) * pixel, y: top + (y + 0.5) * pixel }), i = Math.floor(from.x), j = Math.floor(from.y);
    if (i >= 0 && j >= 0 && i < width && j < height) out[y * cols + x] = grey[j * width + i];
  }
  return { width: cols, height: rows, grey: out, place: [pixel, 0, 0, pixel, left, top] };
}

/** Solves a small set of equations. Each row holds its numbers and then the answer. */
function solve(rows: number[][]): number[] | null {
  const count = rows.length;
  for (let i = 0; i < count; i++) {
    const best = rows.slice(i).reduce((most, row, k) => (Math.abs(row[i]) > Math.abs(rows[most][i]) ? i + k : most), i);
    if (Math.abs(rows[best][i]) < 1e-9) return null;
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let j = 0; j < count; j++) if (j !== i) { const share = rows[j][i] / rows[i][i]; for (let k = i; k <= count; k++) rows[j][k] -= share * rows[i][k]; }
  }
  return rows.map((row, i) => row[count] / row[i]);
}

/**
 * Turns a photo taken at an angle into a straight, measured picture. The corners of a rectangle
 * of known size are given in the drawing, clockwise from the top left.
 */
export function straighten(picture: PlanPicture, corners: Point[], metres: { width: number; length: number }): PlanDrawing | null {
  const { width, height, grey } = picture, back = invert(picture.place);
  const marked = corners.map(corner => apply(back, corner));
  const real = [{ x: 0, y: 0 }, { x: metres.width, y: 0 }, { x: metres.width, y: metres.length }, { x: 0, y: metres.length }];
  const answer = solve(real.flatMap(({ x, y }, i) => { const { x: u, y: v } = marked[i]; return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]; }));
  if (!answer) return null;
  const side = (i: number) => Math.hypot(marked[(i + 1) % 4].x - marked[i].x, marked[(i + 1) % 4].y - marked[i].y) / (i % 2 ? metres.length : metres.width);
  const [across, down] = [metres.width + AROUND * 2, metres.length + AROUND * 2];
  const detail = Math.min(Math.max(side(0), side(1), side(2), side(3)), Math.sqrt(MOST_PIXELS / (across * down)));
  const cols = Math.ceil(across * detail), rows = Math.ceil(down * detail), out = new Uint8Array(cols * rows).fill(255);
  const [a, b, c, d, e, f, g, h] = answer;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const p = (x + 0.5) / detail - AROUND, q = (y + 0.5) / detail - AROUND, w = g * p + h * q + 1;
    const u = (a * p + b * q + c) / w - 0.5, v = (d * p + e * q + f) / w - 0.5, i = Math.floor(u), j = Math.floor(v);
    if (w <= 0 || i < 0 || j < 0 || i + 1 >= width || j + 1 >= height) continue;
    const [s, t, at] = [u - i, v - j, j * width + i];
    out[y * cols + x] = (grey[at] * (1 - s) + grey[at + 1] * s) * (1 - t) + (grey[at + width] * (1 - s) + grey[at + width + 1] * s) * t;
  }
  return { lines: [], areas: [], texts: [], marks: [], metres: 1 / detail, picture: { width: cols, height: rows, grey: out, place: [1, 0, 0, 1, 0, 0] } };
}

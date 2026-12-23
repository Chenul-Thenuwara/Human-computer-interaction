import { contains, distanceToEdge, innerPoint, type Point } from "./polygon";

/** Space for a plan on an A4 page, in millimetres */
const PAGE = { width: 182, height: 235 };
const SCALES = [20, 25, 50, 75, 100, 150, 200, 250, 500, 1000];

/** The largest usual drawing scale (1:50 and so on) at which something this many metres wide and high fits on A4. */
export const drawingScale = (width: number, height: number) =>
  SCALES.find(scale => (width * 1000) / scale <= PAGE.width && (height * 1000) / scale <= PAGE.height) ?? 2000;

/** Moves marks that would cover each other to the right, until each can be read. */
export function spreadMarks<T extends Point>(marks: T[], apart: number): T[] {
  const placed: T[] = [];
  for (const mark of marks) {
    const spot = { ...mark };
    while (placed.some(other => Math.hypot(other.x - spot.x, other.y - spot.y) < apart * 0.8)) spot.x += apart;
    placed.push(spot);
  }
  return placed;
}

/** Where to write a room's name so it covers as few marks as possible. `half` is half the size of the text. */
export function labelSpot(outline: Point[], marks: Point[], half: { x: number; y: number }): Point {
  const middle = innerPoint(outline);
  const covered = (spot: Point) => marks.filter(mark => Math.abs(mark.x - spot.x) < half.x && Math.abs(mark.y - spot.y) < half.y).length;
  const cost = (spot: Point) => covered(spot) * 10 + Math.hypot(spot.x - middle.x, spot.y - middle.y);
  let best = middle;
  const [xs, ys] = [outline.map(p => p.x), outline.map(p => p.y)];
  for (let x = Math.min(...xs) + half.x; x <= Math.max(...xs) - half.x; x += 0.2) {
    for (let y = Math.min(...ys) + half.y; y <= Math.max(...ys) - half.y; y += 0.2) {
      const spot = { x, y };
      if (contains(outline, spot) && distanceToEdge(outline, spot) >= half.y && cost(spot) < cost(best)) best = spot;
    }
  }
  return best;
}

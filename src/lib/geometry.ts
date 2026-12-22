import { contains, crosses, type Point as Corner } from "./polygon";

interface Size {
  width: number;
  depth: number;
}

interface Point {
  x: number;
  y: number;
}

/** Axis-aligned space an item takes up once rotated by any angle, in metres. */
export function rotatedFootprint({ width, depth }: Size, rotation = 0): Size {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  return { width: width * cos + depth * sin, depth: width * sin + depth * cos };
}

const clampAxis = (value: number, size: number, limit: number) =>
  size >= limit ? limit / 2 : Math.max(size / 2, Math.min(limit - size / 2, value));

/** The item's corners, a hair inside its real size so that touching a wall is allowed. */
function itemCorners({ x, y }: Point, { width, depth }: Size, rotation = 0): Point[] {
  const radians = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const [w, d] = [Math.max(width / 2 - 0.002, 0), Math.max(depth / 2 - 0.002, 0)];
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => ({ x: x + a * cos - b * sin, y: y + a * sin + b * cos }));
}

function fitsIn(outline: Corner[], centre: Point, item: Size & { rotation?: number }): boolean {
  const corners = itemCorners(centre, item, item.rotation);
  return corners.every(corner => contains(outline, corner))
    && !corners.some((a, i) => outline.some((c, j) => crosses(a, corners[(i + 1) % 4], c, outline[(j + 1) % outline.length])))
    && !outline.some(corner => contains(corners, corner));
}

/** Looks around a point in widening circles for the closest place that fits. */
function nearestFit(target: Point, item: Size & { rotation?: number }, outline: Corner[], reach: number): Point | null {
  for (let radius = 0; radius <= reach; radius += 0.1) {
    let best: Point | null = null;
    let least = Infinity;
    for (let step = 0; step < 32; step++) {
      const [dx, dy] = [Math.cos((step * Math.PI) / 16), Math.sin((step * Math.PI) / 16)];
      const at = (distance: number) => ({ x: target.x + dx * distance, y: target.y + dy * distance });
      if (!fitsIn(outline, at(radius), item)) continue;
      // Step back towards the target until it only just fits
      let [near, far] = [Math.max(0, radius - 0.1), radius];
      for (let i = 0; i < 8; i++) { const middle = (near + far) / 2; if (fitsIn(outline, at(middle), item)) far = middle; else near = middle; }
      if (far < least) [best, least] = [at(far), far];
    }
    if (best) return best;
  }
  return null;
}

/** Nearest centre position that keeps an item inside the room. Items too big for the room are centred. */
export function clampToRoom(position: Point, item: Size & { rotation?: number }, room: { width: number; length: number; outline?: Corner[] }): Point {
  const footprint = rotatedFootprint(item, item.rotation);
  const clamped = {
    x: clampAxis(position.x, footprint.width, room.width),
    y: clampAxis(position.y, footprint.depth, room.length),
  };
  if (!room.outline || fitsIn(room.outline, clamped, item)) return clamped;
  return nearestFit(clamped, item, room.outline, Math.hypot(room.width, room.length)) ?? clamped;
}

/** Whether a point, given relative to the item's centre, lies on the rotated item. */
export function isPointOnItem(offset: Point, { width, depth }: Size, rotation = 0): boolean {
  const radians = (-rotation * Math.PI) / 180;
  const x = offset.x * Math.cos(radians) - offset.y * Math.sin(radians);
  const y = offset.x * Math.sin(radians) + offset.y * Math.cos(radians);
  return Math.abs(x) <= width / 2 && Math.abs(y) <= depth / 2;
}

/** Rounds a position to the nearest grid line. */
export function snapToGrid(position: Point, step = 0.5): Point {
  return { x: Math.round(position.x / step) * step, y: Math.round(position.y / step) * step };
}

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

/** Nearest centre position that keeps an item inside the room. Items too big for the room are centred. */
export function clampToRoom(position: Point, item: Size & { rotation?: number }, room: { width: number; length: number }): Point {
  const footprint = rotatedFootprint(item, item.rotation);
  return {
    x: clampAxis(position.x, footprint.width, room.width),
    y: clampAxis(position.y, footprint.depth, room.length),
  };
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

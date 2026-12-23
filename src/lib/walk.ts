import type { RoomData } from "./design-context";
import { isObstacle, itemShape } from "./clearance";
import { contains, distanceToEdge, innerPoint, type Point } from "./polygon";
import { roomOutline, wallLine, wallSides, type WallLine } from "./shape";
import { buildWalls, planLine, wallPieces } from "./walls";

/** Space to keep from walls, in metres. */
export const SHOULDER = 0.22;
/** Openings lower than this can be walked through, windows can't. */
const STEP_OVER = 0.3;
const HEAD = 1.7;

/** Part of a wall that stops someone walking, measured along it and into the room. */
export interface WallBlock { line: WallLine; from: number; to: number; near: number; far: number }

/** Every stretch of wall that stops someone walking, widened so they can't stand inside it. */
export function wallBlocks(rooms: RoomData[]): WallBlock[] {
  return rooms.flatMap(data => {
    const walls = buildWalls(data, rooms);
    return wallSides(data.room).flatMap(side => {
      const wall = walls[side];
      const line = planLine(data.room, side);
      const [near, far] = wall.shared ? [0, wall.depth] : [-wall.depth, 0];
      return wallPieces(wall).filter(piece => piece.bottom < HEAD && piece.top > STEP_OVER)
        .map(({ start, end }) => ({ line, from: start - SHOULDER / 4, to: end + SHOULDER / 4, near: near - SHOULDER, far: far + SHOULDER }));
    });
  });
}

export const isBlocked = (blocks: WallBlock[], x: number, z: number) => blocks.some(({ line, from, to, near, far }) => {
  const [dx, dz] = [x - line.x, z - line.y];
  const along = dx * line.dir.x + dz * line.dir.y;
  const across = dx * line.normal.x + dz * line.normal.y;
  return along > from && along < to && across > near && across < far;
});

/** Just inside a corner, looking across the room. In a rectangle it is the one nearest the bottom right of the plan. */
function cornerPoint(room: RoomData["room"]) {
  const { width, length, position } = room;
  const [left, top] = [position?.x ?? 0, position?.z ?? 0];
  if (!room.outline) return { x: left + width - Math.min(0.6, width / 4), z: top + length - Math.min(0.6, length / 4), yaw: Math.atan2(width, length) };
  const outline = roomOutline(room);
  const middle = innerPoint(outline);
  const sides = wallSides(room);
  const corners = sides.map((side, i) => {
    const [after, before] = [wallLine(room, side), wallLine(room, sides[(i + sides.length - 1) % sides.length])];
    return { x: after.x + (after.normal.x + before.normal.x) * 0.6, y: after.y + (after.normal.y + before.normal.y) * 0.6 };
  }).filter(point => contains(outline, point));
  const start = corners.reduce((best, point) => (Math.hypot(point.x - middle.x, point.y - middle.y) > Math.hypot(best.x - middle.x, best.y - middle.y) ? point : best), middle);
  return { x: left + start.x, z: top + start.y, yaw: start === middle ? 0 : Math.atan2(start.x - middle.x, start.y - middle.y) };
}

/** Where a walk through a room starts: in a corner with a view, and never inside a piece of furniture. */
export function startingPoint({ room, furniture }: Pick<RoomData, "room" | "furniture">) {
  const corner = cornerPoint(room), [left, top] = [room.position?.x ?? 0, room.position?.z ?? 0];
  const shapes = furniture.filter(isObstacle).map(item => itemShape(item)), outline = roomOutline(room);
  const isFree = (point: Point, space: number) => contains(outline, point) && distanceToEdge(outline, point) > SHOULDER + 0.1 && shapes.every(shape => !contains(shape, point) && distanceToEdge(shape, point) > space);
  const wanted = { x: corner.x - left, y: corner.z - top };
  if (!shapes.length || isFree(wanted, 0.2)) return corner;
  let best: Point | null = null;
  for (let x = 0.3; x < room.width; x += 0.2) for (let y = 0.3; y < room.length; y += 0.2) {
    if (isFree({ x, y }, 0.3) && (!best || Math.hypot(x - wanted.x, y - wanted.y) < Math.hypot(best.x - wanted.x, best.y - wanted.y))) best = { x, y };
  }
  if (!best) return corner;
  const middle = innerPoint(outline);
  return { x: left + best.x, z: top + best.y, yaw: Math.atan2(best.x - middle.x, best.y - middle.y) };
}

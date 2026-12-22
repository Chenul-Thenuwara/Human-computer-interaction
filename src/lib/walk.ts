import type { RoomData } from "./design-context";
import type { Box } from "./outdoor";
import { buildWalls, WALL_SIDES, wallPieces } from "./walls";

/** Space to keep from walls, in metres. */
const SHOULDER = 0.22;
/** Openings lower than this can be walked through, windows can't. */
const STEP_OVER = 0.3;
const HEAD = 1.7;

/** Every stretch of wall that stops someone walking, widened so they can't stand inside it. */
export function wallBlocks(rooms: RoomData[]): Box[] {
  return rooms.flatMap(data => {
    const walls = buildWalls(data, rooms);
    const { width, length, position } = data.room;
    const x = position?.x ?? 0;
    const z = position?.z ?? 0;
    return WALL_SIDES.flatMap(side => {
      const wall = walls[side];
      const [near, far] = wall.shared ? [0, wall.depth] : [-wall.depth, 0];
      return wallPieces(wall).filter(piece => piece.bottom < HEAD && piece.top > STEP_OVER).map(({ start, end }) => {
        const [from, to] = [start - SHOULDER / 4, end + SHOULDER / 4];
        const [out, into] = [near - SHOULDER, far + SHOULDER];
        if (side === "front") return { left: x + from, right: x + to, top: z + out, bottom: z + into };
        if (side === "back") return { left: x + from, right: x + to, top: z + length - into, bottom: z + length - out };
        if (side === "left") return { left: x + out, right: x + into, top: z + from, bottom: z + to };
        return { left: x + width - into, right: x + width - out, top: z + from, bottom: z + to };
      });
    });
  });
}

/** Just inside the corner nearest the bottom right of the plan, looking across the room. */
export function startingPoint({ room: { width, length, position } }: RoomData) {
  const x = (position?.x ?? 0) + width - Math.min(0.6, width / 4);
  const z = (position?.z ?? 0) + length - Math.min(0.6, length / 4);
  return { x, z, yaw: Math.atan2(width, length) };
}

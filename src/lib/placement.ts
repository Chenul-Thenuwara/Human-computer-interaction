import type { FurnitureItem, Room } from "./design-context";
import { clampToRoom, isPointOnItem } from "./geometry";
import { wallLine, wallSides } from "./shape";

interface Point { x: number; y: number }

const SOFT: Record<string, number> = { sofa: 0.45, armchair: 0.45, chair: 0.45, bed: 0.58, bench: 0.45 };
const SURFACES = /table|desk|dresser|cabinet|nightstand|tv-unit|console|stool|ottoman|sideboard/;

/** How high something stands when put on this item, or null when nothing can. */
export function surfaceHeight(item: FurnitureItem): number | null {
  if ((item.mount ?? "floor") !== "floor") return null;
  if (SOFT[item.type]) return Math.min(SOFT[item.type], item.height);
  if (item.type === "kitchen") return item.height < 1.1 ? Math.min(item.height, 0.91) : null;
  return SURFACES.test(item.type) && item.height < 1.4 ? item.height : null;
}

const isOver = (support: FurnitureItem, point: Point) =>
  !!support.position && isPointOnItem({ x: point.x - support.position.x, y: point.y - support.position.y }, support, support.rotation);

/** Against the nearest wall, facing into the room. */
function toWall(point: Point, item: FurnitureItem, room: Room): Partial<FurnitureItem> {
  const spots = wallSides(room).map(side => {
    const { x, y, dir, normal, length } = wallLine(room, side);
    const [dx, dy] = [point.x - x, point.y - y];
    const reach = Math.min(item.width / 2, length / 2);
    const along = Math.min(Math.max(dx * dir.x + dy * dir.y, reach), length - reach);
    const away = Math.hypot(dx - dir.x * along, dy - dir.y * along);
    const position = { x: x + dir.x * along + (normal.x * item.depth) / 2, y: y + dir.y * along + (normal.y * item.depth) / 2 };
    return { away: room.outline ? away : dx * normal.x + dy * normal.y, position, rotation: (Math.round((Math.atan2(-normal.x, normal.y) * 180) / Math.PI) + 360) % 360 };
  });
  const { position, rotation } = spots.reduce((best, spot) => (spot.away < best.away ? spot : best));
  // On a slanted wall the item is already as close as it can be
  return { rotation, position: rotation % 90 ? position : clampToRoom(position, { ...item, rotation }, room) };
}

/** Where an item ends up when dropped at a point: on a wall, on top of furniture, or on the floor. */
export function settle(item: FurnitureItem, point: Point, room: Room, others: FurnitureItem[]): Partial<FurnitureItem> {
  if (item.mount === "wall") return toWall(point, item, room);
  const position = clampToRoom(point, item, room);
  if (item.mount !== "top") return { position };
  const heights = others.filter(other => other.id !== item.id && isOver(other, position)).map(surfaceHeight).filter(height => height !== null);
  return { position, elevation: Math.max(0, ...heights) };
}

/** Moves an item, taking along whatever stands on it. */
export function moveItem(furniture: FurnitureItem[], id: string, point: Point, room: Room): FurnitureItem[] {
  const item = furniture.find(other => other.id === id);
  if (!item) return furniture;
  const moved = { ...item, ...settle(item, point, room, furniture) };
  if (!item.position || !moved.position) return furniture.map(other => (other.id === id ? moved : other));
  const by = { x: moved.position.x - item.position.x, y: moved.position.y - item.position.y };
  const surface = surfaceHeight(item);
  return furniture.map(other => {
    if (other.id === id) return moved;
    const carried = surface !== null && other.mount === "top" && other.position && Math.abs((other.elevation ?? 0) - surface) < 0.01 && isOver(item, other.position);
    return carried ? { ...other, position: { x: other.position!.x + by.x, y: other.position!.y + by.y } } : other;
  });
}

/** Height of an item's base above the floor. Ceiling items follow the ceiling when the room's height changes. */
export const itemElevation = (item: FurnitureItem, room: Pick<Room, "height">) =>
  item.mount === "ceiling" ? Math.max(0, room.height - item.height) : item.elevation;

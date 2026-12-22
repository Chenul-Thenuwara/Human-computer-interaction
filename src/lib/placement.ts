import type { FurnitureItem, Room } from "./design-context";
import { clampToRoom, isPointOnItem } from "./geometry";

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
  const gaps = { front: point.y, back: room.length - point.y, left: point.x, right: room.width - point.x };
  const wall = (Object.keys(gaps) as (keyof typeof gaps)[]).reduce((a, b) => (gaps[b] < gaps[a] ? b : a));
  const rotation = { front: 0, right: 90, back: 180, left: 270 }[wall];
  const near = item.depth / 2;
  const position = { front: { x: point.x, y: near }, back: { x: point.x, y: room.length - near }, left: { x: near, y: point.y }, right: { x: room.width - near, y: point.y } }[wall];
  return { rotation, position: clampToRoom(position, { ...item, rotation }, room) };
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

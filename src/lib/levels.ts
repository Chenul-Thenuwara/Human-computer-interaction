import type { Design, Room, RoomData } from "./design-context";
import type { OutdoorItem } from "./outdoor";
import { overlapArea, type Rect } from "./polygon";
import { floorArea, footprintPieces } from "./shape";

/** Thickness of the floor between two storeys, in metres. */
export const SLAB = 0.25;
export const MAX_LEVELS = 40;

/** 0 is the ground floor. */
export const levelOf = (item: { level?: number }) => item.level ?? 0;
export const roomsOn = (rooms: RoomData[], level: number) => rooms.filter(({ room }) => levelOf(room) === level);
export const levelCount = (rooms: RoomData[]) => Math.max(0, ...rooms.map(({ room }) => levelOf(room))) + 1;
export const levelName = (level: number) => (level === 0 ? "Ground floor" : `Floor ${level}`);

/** From one floor to the one above it. */
export const storeyHeight = (rooms: RoomData[], level: number) => Math.max(0, ...roomsOn(rooms, level).map(({ room }) => room.height)) + SLAB;

/** Height of a floor above the ground. */
export function levelBase(rooms: RoomData[], level: number): number {
  let base = 0;
  for (let below = 0; below < level; below++) base += storeyHeight(rooms, below);
  return base;
}

/** Building parts that can rise past several floors. */
const TALL = ["block", "column", "screen", "lift"];
/** Parts of a building starting this high would hide the rooms below them. */
const OVERHEAD = 1.8;

/** What to show beside the rooms when looking into one floor: its own parts, with tall ones cut level with the walls. */
export function besideFloor(items: OutdoorItem[], rooms: RoomData[], level: number): OutdoorItem[] {
  const floor = levelBase(rooms, level);
  const top = floor + Math.max(0, ...roomsOn(rooms, level).map(({ room }) => room.height));
  return items.flatMap<OutdoorItem>(item => {
    if (item.kind === "structure" && TALL.includes(item.style)) {
      const bottom = levelBase(rooms, levelOf(item)) + (item.base ?? 0);
      const from = Math.max(bottom, floor);
      const height = Math.min(bottom + item.height, top) - from;
      return height > 0.05 ? [{ ...item, level, base: from - floor, height }] : [];
    }
    if (levelOf(item) !== level) return [];
    if (item.kind === "structure") return (item.base ?? 0) < OVERHEAD ? [item] : [];
    return item.kind === "ground" || (item.kind === "model" && level > 0) ? [item] : [];
  });
}

/** The rectangle around a room. */
export const roomRect = ({ position, width, length }: Room): Rect => ({ x: position?.x ?? 0, z: position?.z ?? 0, width, length });

/** How much of a room has rooms on top of it, from 0 to 1. */
export function coveredShare(data: RoomData, rooms: RoomData[]): number {
  const above = roomsOn(rooms, levelOf(data.room) + 1);
  return above.length ? Math.min(1, overlapArea(footprintPieces(data.room), above.flatMap(other => footprintPieces(other.room))) / floorArea(data.room)) : 0;
}

/** What is left of a rectangle after cutting others out of it. */
export function cutOut(rect: Rect, holes: Rect[]): Rect[] {
  return holes.reduce<Rect[]>((pieces, hole) => pieces.flatMap(piece => {
    const left = Math.max(piece.x, hole.x);
    const right = Math.min(piece.x + piece.width, hole.x + hole.width);
    const top = Math.max(piece.z, hole.z);
    const bottom = Math.min(piece.z + piece.length, hole.z + hole.length);
    if (right - left < 0.001 || bottom - top < 0.001) return [piece];
    return [
      { x: piece.x, z: piece.z, width: piece.width, length: top - piece.z },
      { x: piece.x, z: bottom, width: piece.width, length: piece.z + piece.length - bottom },
      { x: piece.x, z: top, width: left - piece.x, length: bottom - top },
      { x: right, z: top, width: piece.x + piece.width - right, length: bottom - top },
    ].filter(part => part.width > 0.001 && part.length > 0.001);
  }), [rect]);
}

const shift = <T extends { level?: number }>(item: T, by: number): T => ({ ...item, level: levelOf(item) + by });

/** Adds copies of a floor directly above it, moving any higher floors up. */
export function copyFloor(design: Design, level: number, copies: number, newId: () => string): Design {
  const count = Math.min(copies, MAX_LEVELS - levelCount(design.rooms));
  if (count < 1) return design;
  const raise = <T extends { level?: number }>(item: T) => (levelOf(item) > level ? shift(item, count) : item);
  const steps = Array.from({ length: count }, (_, i) => i + 1);
  const outdoor = design.outdoor ?? [];
  // Stairs, balconies and railings repeat with the floor. Ground, fences and plants stay in the garden.
  const repeats = (item: OutdoorItem) => levelOf(item) === level && (level > 0 || (item.kind === "structure" && ["balcony", "stairs", "lift", "column"].includes(item.style)));
  return {
    ...design,
    rooms: [
      ...design.rooms.map(data => ({ ...data, room: raise(data.room) })),
      ...steps.flatMap(step => roomsOn(design.rooms, level).map(data => ({
        ...data,
        id: newId(),
        room: { ...shift(data.room, step), features: data.room.features?.map(feature => ({ ...feature, id: newId() })) },
        furniture: data.furniture.map(item => ({ ...item, id: newId() })),
      }))),
    ],
    outdoor: [
      ...outdoor.map(raise),
      ...steps.flatMap(step => outdoor.filter(repeats).map(item => ({ ...shift(item, step), id: newId() }))),
    ],
  };
}

/** Adds one empty room as big as the floor below, on a new top floor. */
export function addEmptyFloor(design: Design, name: string, newId: () => string): Design {
  const top = levelCount(design.rooms) - 1;
  if (top + 1 >= MAX_LEVELS) return design;
  const below = roomsOn(design.rooms, top);
  const rects = below.map(({ room }) => roomRect(room));
  const x = Math.min(...rects.map(rect => rect.x));
  const z = Math.min(...rects.map(rect => rect.z));
  const width = Math.max(...rects.map(rect => rect.x + rect.width)) - x;
  const length = Math.max(...rects.map(rect => rect.z + rect.length)) - z;
  const look = { ...below[0].room };
  delete look.features;
  if (below.length > 1) delete look.outline;
  return { ...design, rooms: [...design.rooms, { id: newId(), name, furniture: [], room: { ...look, width, length, position: { x, z }, level: top + 1 } }] };
}

/** Removes a floor with everything on it and moves the floors above down. The last floor stays. */
export function removeFloor(design: Design, level: number): Design {
  if (levelCount(design.rooms) < 2) return design;
  const keep = <T extends { level?: number }>(item: T) => (levelOf(item) > level ? shift(item, -1) : item);
  return {
    ...design,
    rooms: design.rooms.filter(({ room }) => levelOf(room) !== level).map(data => ({ ...data, room: keep(data.room) })),
    // The garden belongs to the ground, not to the ground floor
    outdoor: design.outdoor?.filter(item => levelOf(item) !== level || (level === 0 && item.kind !== "structure")).map(keep),
  };
}

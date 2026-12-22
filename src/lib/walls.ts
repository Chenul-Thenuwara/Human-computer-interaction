import type { Room, RoomData, WallFeature, WallSide } from "./design-context";
import { levelOf } from "./levels";

export const WALL_SIDES: WallSide[] = ["front", "back", "left", "right"];
export const DEFAULT_WALL_THICKNESS = 0.15;
export const MIN_WALL_THICKNESS = 0.05;
export const MAX_WALL_THICKNESS = 0.5;

/** Looks to choose from. The first one is used when none is set. */
export const FEATURE_STYLES = {
  door: { panel: "Panel door", flush: "Plain door", glass: "Glass door", sliding: "Sliding glass doors", garage: "Garage door" },
  window: { casement: "Opening window", fixed: "Large pane", grid: "Small panes", slats: "Slatted shutter" },
  opening: {},
} as const;
/** Sizes that suit a style better than the usual ones. */
export const STYLE_SIZES: Record<string, Partial<Pick<WallFeature, "width" | "height" | "elevation">>> = {
  sliding: { width: 2.4, height: 2.2 }, garage: { width: 2.6, height: 2.2 }, fixed: { width: 1.8, height: 1.5, elevation: 0.6 },
};

/** Usual sizes, in metres. */
export const FEATURE_DEFAULTS: Record<WallFeature["type"], Pick<WallFeature, "width" | "height" | "elevation">> = {
  door: { width: 0.9, height: 2.1, elevation: 0 },
  opening: { width: 1.2, height: 2.1, elevation: 0 },
  window: { width: 1.2, height: 1.2, elevation: 0.9 },
};

const OPPOSITE: Record<WallSide, WallSide> = { front: "back", back: "front", left: "right", right: "left" };

export interface Opening {
  start: number;
  end: number;
  bottom: number;
  top: number;
  /** Set when the door or window belongs to this room, not the one next door */
  feature?: WallFeature;
}

export interface Wall {
  side: WallSide;
  length: number;
  height: number;
  /** How much of the wall this room draws: half when the wall is shared */
  depth: number;
  /** Shared walls are drawn inside the room, so the two halves meet at the boundary */
  shared: boolean;
  /** Extra length that fills the outside corners */
  extendStart: number;
  extendEnd: number;
  openings: Opening[];
}

export const wallLength = (room: Room, side: WallSide) => (side === "front" || side === "back" ? room.width : room.length);

export const wallThickness = (room: Room, side: WallSide) =>
  room.wallThicknesses?.[side] ?? room.wallThickness ?? DEFAULT_WALL_THICKNESS;

/** Fits a door or window inside its wall. */
export function fitFeature<T extends Pick<WallFeature, "position" | "width" | "height" | "elevation">>(feature: T, length: number, height: number): T {
  const width = Math.min(feature.width, length);
  const elevation = Math.min(Math.max(feature.elevation || 0, 0), Math.max(height - 0.2, 0));
  return {
    ...feature,
    width,
    elevation,
    height: Math.min(feature.height, height - elevation),
    position: Math.min(Math.max(feature.position, width / 2), length - width / 2),
  };
}

/** A sensible place for a new door or window: the first wall with a free gap, nearest its middle. */
export function newFeature(room: Room, type: WallFeature["type"]): Omit<WallFeature, "id"> {
  const place = (wall: WallSide, position: number) =>
    ({ type, wall, ...fitFeature({ ...FEATURE_DEFAULTS[type], position }, wallLength(room, wall), room.height) });
  for (const wall of WALL_SIDES) {
    const length = wallLength(room, wall);
    const taken = (room.features ?? []).filter(feature => feature.wall === wall).map(feature => fitFeature(feature, length, room.height));
    for (let offset = 0; offset <= length / 2; offset += 0.1) {
      for (const position of [length / 2 - offset, length / 2 + offset]) {
        const candidate = place(wall, position);
        if (taken.every(other => Math.abs(other.position - candidate.position) >= (other.width + candidate.width) / 2 + 0.1)) return candidate;
      }
    }
  }
  return place("front", room.width / 2);
}

/** Where a wall sits in the plan: the line it lies on, and where it starts along that line. */
function placement(room: Room, side: WallSide) {
  const x = room.position?.x ?? 0;
  const z = room.position?.z ?? 0;
  if (side === "front") return { line: z, start: x };
  if (side === "back") return { line: z + room.length, start: x };
  if (side === "left") return { line: x, start: z };
  return { line: x + room.width, start: z };
}

function neighbours(data: RoomData, side: WallSide, rooms: RoomData[]) {
  const own = placement(data.room, side);
  const ownEnd = own.start + wallLength(data.room, side);
  return rooms.filter(other => {
    if (other.id === data.id || levelOf(other.room) !== levelOf(data.room)) return false;
    const facing = placement(other.room, OPPOSITE[side]);
    const overlap = Math.min(ownEnd, facing.start + wallLength(other.room, OPPOSITE[side])) - Math.max(own.start, facing.start);
    return Math.abs(facing.line - own.line) < 0.05 && overlap > 0.1;
  });
}

const toOpening = (feature: WallFeature, length: number, height: number): Opening => {
  const fitted = fitFeature(feature, length, height);
  return {
    start: fitted.position - fitted.width / 2,
    end: fitted.position + fitted.width / 2,
    bottom: fitted.elevation,
    top: fitted.elevation + fitted.height,
    feature: fitted,
  };
};

export function buildWalls(data: RoomData, rooms: RoomData[]): Record<WallSide, Wall> {
  const { room } = data;
  const base = Object.fromEntries(WALL_SIDES.map(side => {
    const beside = neighbours(data, side, rooms);
    const shared = beside.length > 0;
    const thickness = Math.max(wallThickness(room, side), ...beside.map(other => wallThickness(other.room, OPPOSITE[side])));
    return [side, { beside, shared, depth: shared ? thickness / 2 : thickness }];
  })) as Record<WallSide, { beside: RoomData[]; shared: boolean; depth: number }>;
  const outside = (side: WallSide) => (base[side].shared ? 0 : base[side].depth);

  return Object.fromEntries(WALL_SIDES.map(side => {
    const { beside, shared, depth } = base[side];
    const length = wallLength(room, side);
    const { start } = placement(room, side);
    const across = side === "front" || side === "back";

    const own = (room.features ?? []).filter(feature => feature.wall === side).map(feature => toOpening(feature, length, room.height));
    // Cut the neighbour's doors and windows through this half of the wall too
    const theirs = beside.flatMap(other => {
      const facing = OPPOSITE[side];
      const offset = placement(other.room, facing).start - start;
      return (other.room.features ?? [])
        .filter(feature => feature.wall === facing)
        .map(feature => toOpening(feature, wallLength(other.room, facing), other.room.height))
        .map(({ start: from, end, bottom, top }) => ({
          start: Math.max(from + offset, 0), end: Math.min(end + offset, length), bottom, top: Math.min(top, room.height),
        }))
        .filter(opening => opening.end > opening.start && opening.top > opening.bottom);
    });

    const wall: Wall = {
      side, length, height: room.height, depth, shared,
      extendStart: across && !shared ? outside("left") : 0,
      extendEnd: across && !shared ? outside("right") : 0,
      openings: [...own, ...theirs],
    };
    return [side, wall];
  })) as Record<WallSide, Wall>;
}

export interface WallPiece { start: number; end: number; bottom: number; top: number }

/** Splits a wall into solid blocks around its openings. */
export function wallPieces(wall: Wall, height = wall.height): WallPiece[] {
  const from = -wall.extendStart;
  const to = wall.length + wall.extendEnd;
  const cuts = [...new Set([from, to, ...wall.openings.flatMap(opening => [opening.start, opening.end])])].sort((a, b) => a - b);
  const pieces: WallPiece[] = [];

  for (let i = 0; i < cuts.length - 1; i++) {
    const [start, end] = [cuts[i], cuts[i + 1]];
    if (end - start < 0.001) continue;
    const middle = (start + end) / 2;
    const gaps = wall.openings
      .filter(opening => opening.start < middle && opening.end > middle)
      .sort((a, b) => a.bottom - b.bottom);
    let bottom = 0;
    for (const gap of gaps) {
      if (gap.bottom - bottom > 0.001) pieces.push({ start, end, bottom, top: Math.min(gap.bottom, height) });
      bottom = Math.max(bottom, gap.top);
      if (bottom >= height) break;
    }
    if (height - bottom > 0.001) pieces.push({ start, end, bottom, top: height });
  }
  return pieces;
}

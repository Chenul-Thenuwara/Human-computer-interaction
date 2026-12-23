import type { Room, RoomData, WallFeature, WallSide } from "./design-context";
import { levelOf } from "./levels";
import { WALL_SIDES, wallLength, wallLine, wallSides, type WallLine } from "./shape";

export { WALL_SIDES, wallLength, wallSides };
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
  /** How far each face reaches past (or stops short of) the wall's ends, so walls meet neatly at any angle. Only in rooms with an outline. */
  mitre?: { start: Faces; end: Faces };
}
/** Distances for the faces outside and inside the room. */
interface Faces { outer: number; inner: number }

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
  for (const wall of wallSides(room)) {
    const length = wallLength(room, wall);
    const taken = (room.features ?? []).filter(feature => feature.wall === wall).map(feature => fitFeature(feature, length, room.height));
    for (let offset = 0; offset <= length / 2; offset += 0.1) {
      for (const position of [length / 2 - offset, length / 2 + offset]) {
        const candidate = place(wall, position);
        if (taken.every(other => Math.abs(other.position - candidate.position) >= (other.width + candidate.width) / 2 + 0.1)) return candidate;
      }
    }
  }
  const [first] = wallSides(room);
  return place(first, wallLength(room, first) / 2);
}

/** The line of a wall's inside face on the plan. */
export function planLine(room: Room, side: WallSide): WallLine {
  const line = wallLine(room, side);
  return { ...line, x: line.x + (room.position?.x ?? 0), y: line.y + (room.position?.z ?? 0) };
}

interface Neighbour { room: Room; side: WallSide; /** Where its wall starts, measured along ours */ start: number; /** 1 when both are measured the same way */ way: number }

/** Walls of other rooms that touch this one. */
function neighbours(data: RoomData, side: WallSide, rooms: RoomData[]): Neighbour[] {
  const own = planLine(data.room, side);
  return rooms.flatMap(({ id, room }) => {
    if (id === data.id || levelOf(room) !== levelOf(data.room)) return [];
    return wallSides(room).flatMap(otherSide => {
      const other = planLine(room, otherSide);
      if (own.normal.x * other.normal.x + own.normal.y * other.normal.y > -0.999) return [];
      const [dx, dy] = [other.x - own.x, other.y - own.y];
      if (Math.abs(dx * own.normal.x + dy * own.normal.y) >= 0.05) return [];
      const start = dx * own.dir.x + dy * own.dir.y;
      const way = own.dir.x * other.dir.x + own.dir.y * other.dir.y > 0 ? 1 : -1;
      const end = start + way * other.length;
      return Math.min(own.length, Math.max(start, end)) - Math.max(0, Math.min(start, end)) > 0.1 ? [{ room, side: otherSide, start, way }] : [];
    });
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

/** Where a wall's two faces meet those of the wall before (or after) it at a shared corner, measured from that corner. */
function meet(own: WallLine, ownFaces: Faces, other: WallLine, otherFaces: Faces): Faces {
  const across = own.dir.x * other.normal.x + own.dir.y * other.normal.y;
  if (Math.abs(across) < 0.05) return { outer: 0, inner: 0 };
  const alike = own.normal.x * other.normal.x + own.normal.y * other.normal.y;
  const limit = 4 * Math.max(...[ownFaces, otherFaces].map(({ outer, inner }) => inner - outer));
  const at = (mine: number, theirs: number) => Math.min(Math.max((theirs - mine * alike) / across, -limit), limit);
  return { outer: at(ownFaces.outer, otherFaces.outer), inner: at(ownFaces.inner, otherFaces.inner) };
}

export function buildWalls(data: RoomData, rooms: RoomData[]): Record<WallSide, Wall> {
  const { room } = data;
  const sides = wallSides(room);
  const base = Object.fromEntries(sides.map(side => {
    const beside = neighbours(data, side, rooms);
    const shared = beside.length > 0;
    const thickness = Math.max(wallThickness(room, side), ...beside.map(other => wallThickness(other.room, other.side)));
    return [side, { beside, shared, depth: shared ? thickness / 2 : thickness }];
  })) as Record<WallSide, { beside: Neighbour[]; shared: boolean; depth: number }>;
  const outside = (side: WallSide) => (base[side].shared ? 0 : base[side].depth);
  const faces = (side: WallSide): Faces => (base[side].shared ? { outer: 0, inner: base[side].depth } : { outer: -base[side].depth, inner: 0 });

  return Object.fromEntries(sides.map((side, i) => {
    const { beside, shared, depth } = base[side];
    const length = wallLength(room, side);
    const across = side === "front" || side === "back";

    const own = (room.features ?? []).filter(feature => feature.wall === side).map(feature => toOpening(feature, length, room.height));
    // Cut the neighbour's doors and windows through this half of the wall too
    const theirs = beside.flatMap(({ room: other, side: facing, start, way }) =>
      (other.features ?? [])
        .filter(feature => feature.wall === facing)
        .map(feature => toOpening(feature, wallLength(other, facing), other.height))
        .map(({ start: from, end: to, bottom, top }) => {
          const ends = [start + way * from, start + way * to];
          return { start: Math.max(Math.min(...ends), 0), end: Math.min(Math.max(...ends), length), bottom, top: Math.min(top, room.height) };
        })
        .filter(opening => opening.end > opening.start && opening.top > opening.bottom));

    const wall: Wall = {
      side, length, height: room.height, depth, shared,
      extendStart: across && !shared ? outside("left") : 0,
      extendEnd: across && !shared ? outside("right") : 0,
      openings: [...own, ...theirs],
    };
    if (room.outline) {
      const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]];
      const line = wallLine(room, side);
      wall.mitre = { start: meet(line, faces(side), wallLine(room, before), faces(before)), end: meet(line, faces(side), wallLine(room, after), faces(after)) };
    }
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

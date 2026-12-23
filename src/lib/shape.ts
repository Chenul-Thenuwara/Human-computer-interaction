import type { Room, RoomData, WallFeature, WallSide } from "./design-context";
import { area, bounds, convexPieces, coverWithRects, isSimple, isSquare, offset, rectCorners, signedArea, type Point, type Rect } from "./polygon";

/** Rooms are drawn from their top-left corner. A room without an outline is a rectangle. */
export type Shaped = Pick<Room, "width" | "length" | "outline">;

export const WALL_SIDES: WallSide[] = ["front", "back", "left", "right"];
export const MAX_CORNERS = 24;
const MIN_WALL = 0.1;
const MAX_SIZE = 30;

export const wallSides = (room: Pick<Room, "outline">): WallSide[] => room.outline?.map((_, i) => `w${i}` as const) ?? WALL_SIDES;
export const sideIndex = (side: WallSide) => (side.startsWith("w") ? Number(side.slice(1)) : -1);
const NAMES: Partial<Record<WallSide, string>> = { front: "Top wall", back: "Bottom wall", left: "Left wall", right: "Right wall" };
export const wallName = (side: WallSide) => NAMES[side] ?? `Wall ${sideIndex(side) + 1}`;

export interface WallLine {
  /** Where distances along the wall are measured from */
  x: number; y: number;
  length: number;
  /** Direction along the wall, and from the wall into the room */
  dir: Point; normal: Point;
}

/** The line of a wall's inside face, within the room. */
export function wallLine(room: Shaped, side: WallSide): WallLine {
  const { width, length, outline } = room;
  if (outline) {
    const i = Math.min(Math.max(sideIndex(side), 0), outline.length - 1);
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    const size = Math.hypot(b.x - a.x, b.y - a.y) || 0.001;
    const dir = { x: (b.x - a.x) / size, y: (b.y - a.y) / size };
    return { x: a.x, y: a.y, length: size, dir, normal: { x: -dir.y, y: dir.x } };
  }
  if (side === "back") return { x: 0, y: length, length: width, dir: { x: 1, y: 0 }, normal: { x: 0, y: -1 } };
  if (side === "left") return { x: 0, y: 0, length, dir: { x: 0, y: 1 }, normal: { x: 1, y: 0 } };
  if (side === "right") return { x: width, y: 0, length, dir: { x: 0, y: 1 }, normal: { x: -1, y: 0 } };
  return { x: 0, y: 0, length: width, dir: { x: 1, y: 0 }, normal: { x: 0, y: 1 } };
}
export const wallLength = (room: Shaped, side: WallSide) => wallLine(room, side).length;

/** Corners of the room, clockwise from the top left. */
export const roomOutline = (room: Shaped): Point[] => room.outline ?? rectCorners({ x: 0, z: 0, width: room.width, length: room.length });

/** The room's corners where they stand on the plan. */
export const footprint = (room: Room): Point[] => roomOutline(room).map(p => ({ x: p.x + (room.position?.x ?? 0), y: p.y + (room.position?.z ?? 0) }));
export const footprintPieces = (room: Room) => convexPieces(footprint(room));
export const floorArea = (room: Shaped) => (room.outline ? area(room.outline) : room.width * room.length);

/** Rectangles that cover a room. Rooms with slanted walls count as the rectangle around them. */
export function footprintRects(room: Room): Rect[] {
  const around = { x: room.position?.x ?? 0, z: room.position?.z ?? 0, width: room.width, length: room.length };
  return room.outline && isSquare(room.outline) ? coverWithRects(footprintPieces(room), 0) : [around];
}

export const PRESETS = {
  rectangle: { label: "Rectangle", corners: null },
  l: { label: "L shape", corners: [[0, 0], [1, 0], [1, 0.5], [0.5, 0.5], [0.5, 1], [0, 1]] },
  t: { label: "T shape", corners: [[0, 0], [1, 0], [1, 0.5], [0.7, 0.5], [0.7, 1], [0.3, 1], [0.3, 0.5], [0, 0.5]] },
  u: { label: "U shape", corners: [[0, 0], [0.33, 0], [0.33, 0.5], [0.67, 0.5], [0.67, 0], [1, 0], [1, 1], [0, 1]] },
  cut: { label: "Cut corner", corners: [[0, 0], [0.7, 0], [1, 0.3], [1, 1], [0, 1]] },
} as const;
export type Preset = keyof typeof PRESETS;

const cm = (value: number) => Math.round(value * 100) / 100;

/** The corners of a ready-made shape in a room of this size. */
export const presetOutline = (preset: Preset, { width, length }: Shaped): Point[] | undefined =>
  PRESETS[preset].corners?.map(([x, y]) => ({ x: cm(x * width), y: cm(y * length) }));

/** Why an outline can't be built, or null when it can. */
export function outlineProblem(outline: Point[]): string | null {
  if (outline.length < 3) return "A room needs at least 3 corners.";
  if (outline.length > MAX_CORNERS) return `A room can have up to ${MAX_CORNERS} corners.`;
  if (outline.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return "Every corner needs a number.";
  if (outline.some((a, i) => { const b = outline[(i + 1) % outline.length]; return Math.hypot(a.x - b.x, a.y - b.y) < MIN_WALL; })) return "Every wall must be at least 10 cm long.";
  if (!isSimple(outline)) return "Walls can't cross or touch each other.";
  const { left, top, right, bottom } = bounds(outline);
  if (right - left > MAX_SIZE || bottom - top > MAX_SIZE) return `A room can be up to ${MAX_SIZE} m across.`;
  return area(outline) < 1 ? "A room needs at least 1 m² of floor." : null;
}

/** Finds the wall of a new shape that takes over from an old one: close by and facing the same way. */
function heir(old: WallLine, at: number, walls: WallLine[]): number {
  const p = { x: old.x + old.dir.x * at, y: old.y + old.dir.y * at };
  let best = -1, least = Infinity;
  walls.forEach((wall, i) => {
    const facing = wall.normal.x * old.normal.x + wall.normal.y * old.normal.y;
    if (facing < 0.5) return;
    const along = Math.min(Math.max((p.x - wall.x) * wall.dir.x + (p.y - wall.y) * wall.dir.y, 0), wall.length);
    const away = Math.hypot(p.x - wall.x - wall.dir.x * along, p.y - wall.y - wall.dir.y * along) + (1 - facing);
    if (away < least - 1e-6) [best, least] = [i, away];
  });
  return best;
}

/** Moves one wall straight in or out. Next to a wall in the same line it leaves a step, so only this wall moves. */
export function pushWall(outline: Point[], index: number, distance: number): Point[] {
  const count = outline.length;
  const line = (i: number) => { const [a, b] = [outline[(i + count) % count], outline[(i + 1 + count) % count]]; const size = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / size, y: (b.y - a.y) / size }; };
  const own = line(index);
  const moved = offset(outline, outline.map((_, i) => (i === index ? distance : 0)));
  const straight = (i: number) => { const other = line(i); return Math.abs(own.x * other.y - own.y * other.x) < 0.05; };
  const step = (p: Point): Point => ({ x: p.x + own.y * distance, y: p.y - own.x * distance });
  return outline.flatMap((corner, i) => {
    if (i === index) return straight(index - 1) ? [corner, step(corner)] : [moved[i]];
    if (i === (index + 1) % count) return straight(index + 1) ? [step(corner), corner] : [moved[i]];
    return [corner];
  });
}

/** Puts a new corner in the middle of a wall. */
export const splitWall = (outline: Point[], index: number): Point[] => {
  const [a, b] = [outline[index], outline[(index + 1) % outline.length]];
  return [...outline.slice(0, index + 1), { x: cm((a.x + b.x) / 2), y: cm((a.y + b.y) / 2) }, ...outline.slice(index + 1)];
};

type PerWall<T> = Partial<Record<WallSide, T>>;

/**
 * Gives a room other corners, or makes it a rectangle again. Doors, colours and furniture stay where they are.
 * `sameWalls` says the walls kept their order, as when a corner is dragged.
 */
export function reshape(data: RoomData, corners: Point[] | undefined, sameWalls = false): RoomData {
  const { room } = data;
  const ordered = corners && signedArea(corners) < 0 ? [...corners].reverse() : corners;
  const { left, top, right, bottom } = ordered ? bounds(ordered) : { left: 0, top: 0, right: room.width, bottom: room.length };
  const outline = ordered?.map(p => ({ x: cm(p.x - left), y: cm(p.y - top) }));
  const next: Room = { ...room, width: cm(right - left), length: cm(bottom - top), outline };
  if (!outline) delete next.outline;
  if (left || top) next.position = { x: cm((room.position?.x ?? 0) + left), z: cm((room.position?.z ?? 0) + top) };

  // The old walls, measured from the new top-left corner
  const oldSides = wallSides(room), newSides = wallSides(next);
  const oldLines = oldSides.map(side => { const line = wallLine(room, side); return { ...line, x: line.x - left, y: line.y - top }; });
  const newLines = newSides.map(side => wallLine(next, side));
  const same = sameWalls && oldSides.length === newSides.length && !!room.outline && !!outline;

  next.features = room.features?.flatMap((feature): WallFeature[] => {
    const from = oldSides.indexOf(feature.wall);
    if (from < 0) return [];
    const old = oldLines[from];
    const to = same ? from : heir(old, feature.position, newLines);
    if (to < 0) return [];
    const wall = newLines[to];
    const p = { x: old.x + old.dir.x * feature.position, y: old.y + old.dir.y * feature.position };
    return [{ ...feature, wall: newSides[to], position: cm((p.x - wall.x) * wall.dir.x + (p.y - wall.y) * wall.dir.y) }];
  });
  if (!next.features) delete next.features;

  const carry = <T>(values: PerWall<T> | undefined): PerWall<T> | undefined => values && Object.fromEntries(newLines.flatMap((wall, i) => {
    const from = same ? i : heir(wall, wall.length / 2, oldLines);
    const value = from < 0 ? undefined : values[oldSides[from]];
    return value === undefined ? [] : [[newSides[i], value]];
  })) as PerWall<T>;
  for (const key of ["wallColors", "wallMaterials", "wallThicknesses"] as const) {
    const carried = carry<unknown>(room[key]);
    if (carried) Object.assign(next, { [key]: carried });
  }
  return {
    ...data,
    room: next,
    furniture: left || top ? data.furniture.map(item => (item.position ? { ...item, position: { x: item.position.x - left, y: item.position.y - top } } : item)) : data.furniture,
  };
}

/** Stretches a shaped room to a new width or length. Doors keep their place in proportion. */
export function stretch(room: Room, width: number, length: number): Room {
  if (!room.outline) return { ...room, width, length };
  const outline = room.outline.map(p => ({ x: cm((p.x * width) / room.width), y: cm((p.y * length) / room.length) }));
  const next = { ...room, width, length, outline };
  return { ...next, features: room.features?.map(feature => ({ ...feature, position: (feature.position * wallLength(next, feature.wall)) / wallLength(room, feature.wall) })) };
}

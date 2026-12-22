import type { Room, RoomData, WallFeature, WallSide } from "../design-context";
import { MATERIALS } from "../materials";
import { bounds, isSquare, offset, signedArea, type Point } from "../polygon";
import { wallSides } from "../shape";
import { DEFAULT_WALL_THICKNESS, FEATURE_DEFAULTS, fitFeature, MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, planLine, STYLE_SIZES } from "../walls";
import { apply, chain, type Matrix, type PlanDrawing } from "./drawing";
import type { FoundOpening, FoundRoom } from "./find-rooms";

const cm = (value: number) => Math.round(value * 100) / 100;

/** The same drawing measured in metres, and turned upright. */
export function inMetres(drawing: PlanDrawing, metres: number, degrees = 0): PlanDrawing {
  const [cos, sin] = [Math.cos((-degrees * Math.PI) / 180), Math.sin((-degrees * Math.PI) / 180)];
  const matrix: Matrix = [cos * metres, sin * metres, -sin * metres, cos * metres, 0, 0];
  const move = (p: Point) => apply(matrix, p);
  return {
    ...drawing,
    metres: 1,
    lines: drawing.lines.map(line => ({ ...line, a: move(line.a), b: move(line.b), ...(line.thick && { thick: line.thick * metres }) })),
    areas: drawing.areas.map(area => ({ ...area, rings: area.rings.map(ring => ring.map(move)) })),
    texts: drawing.texts.map(text => ({ ...text, at: move(text.at) })),
    marks: drawing.marks.map(mark => ({ ...mark, from: move(mark.from), to: move(mark.to) })),
    ...(drawing.picture && { picture: { ...drawing.picture, place: chain(drawing.picture.place, matrix) } }),
  };
}

interface Side { a: Point; d: Point; length: number }
const sideOf = (corners: Point[], i: number): Side => { const [a, b] = [corners[i], corners[(i + 1) % corners.length]], length = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6; return { a, d: { x: (b.x - a.x) / length, y: (b.y - a.y) / length }, length }; };

/** The gap between a side and the opposite side of a neighbour, or null when they don't face each other. */
function gapBetween(own: Side, other: Side): { gap: number; shared: number } | null {
  if (own.d.x * other.d.x + own.d.y * other.d.y > -0.999) return null;
  const [dx, dy] = [other.a.x - own.a.x, other.a.y - own.a.y];
  const gap = dx * own.d.y - dy * own.d.x;
  if (gap < -0.02 || gap > 0.65) return null;
  const end = dx * own.d.x + dy * own.d.y, start = end - other.length;
  const shared = Math.min(own.length, end) - Math.max(0, start);
  return shared > 0.25 ? { gap: Math.max(0, gap), shared } : null;
}

export interface ImportOptions { height: number; level: number; /** Where the plan's top left corner goes */ at: { x: number; z: number }; newId: () => string }

/**
 * Turns found rooms into rooms of a design. Rooms here meet in the middle of a shared wall,
 * and measure to the inside face of an outside wall.
 */
export function toRooms(found: FoundRoom[], openings: FoundOpening[], { height, level, at, newId }: ImportOptions): RoomData[] {
  const plans = found.map(room => (signedArea(room.corners) < 0 ? { ...room, corners: [...room.corners].reverse(), thick: [...room.thick.slice(0, -1).reverse(), room.thick.at(-1) ?? null] } : room));
  const built = plans.map(({ corners, thick, name }, index): RoomData => {
    const walls = corners.map((_, i) => {
      const own = sideOf(corners, i);
      const next = plans.flatMap((other, j) => (j === index ? [] : other.corners.flatMap((__, k) => gapBetween(own, sideOf(other.corners, k)) ?? []))).sort((p, q) => q.shared - p.shared)[0];
      const depth = next ? next.gap : thick[i];
      return { out: next ? next.gap / 2 : 0, depth: depth === null || depth < 0.02 ? DEFAULT_WALL_THICKNESS : cm(Math.min(MAX_WALL_THICKNESS, Math.max(MIN_WALL_THICKNESS, depth))) };
    });
    const shape = offset(corners, walls.map(({ out }) => out));
    const { left, top, right, bottom } = bounds(shape);
    const first = shape.indexOf(shape.reduce((best, p) => (p.x + p.y < best.x + best.y ? p : best)));
    const turned = [...shape.slice(first), ...shape.slice(0, first)].map(p => ({ x: cm(p.x - left), y: cm(p.y - top) }));
    const depths = [...walls.slice(first), ...walls.slice(0, first)].map(({ depth }) => depth);
    const plain = shape.length === 4 && isSquare(turned);
    const sides: WallSide[] = plain ? ["front", "right", "back", "left"] : turned.map((_, i) => `w${i}` as const);
    // The most usual thickness is the room's own, the rest are exceptions
    const usual = depths.reduce((best, depth) => (depths.filter(other => other === depth).length > depths.filter(other => other === best).length ? depth : best));
    const exceptions = sides.flatMap((side, i) => (depths[i] === usual ? [] : [[side, depths[i]] as const]));
    return {
      id: newId(),
      name: name?.slice(0, 40) ?? `Room ${index + 1}`,
      furniture: [],
      room: {
        width: cm(right - left), length: cm(bottom - top), height, ...(!plain && { outline: turned }),
        wallColor: "#EDE8DF", floorColor: MATERIALS.laminate_floor_02.color, floorMaterial: "laminate_floor_02",
        wallThickness: usual, ...(exceptions.length && { wallThicknesses: Object.fromEntries(exceptions) }),
        position: { x: cm(left), z: cm(top) }, level,
      },
    };
  });

  for (const { kind, from, to } of openings) {
    const width = Math.hypot(to.x - from.x, to.y - from.y), middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const best = built.flatMap(({ name, room }) => wallSides(room).flatMap(wall => {
      const line = planLine(room, wall), [dx, dy] = [middle.x - line.x, middle.y - line.y];
      const along = dx * line.dir.x + dy * line.dir.y, away = Math.abs(dx * line.normal.x + dy * line.normal.y);
      const slope = Math.abs(((to.x - from.x) * line.dir.y - (to.y - from.y) * line.dir.x) / width);
      // Doors drawn standing open lie across their wall, but still start in it
      return away < 0.6 && along > 0 && along < line.length && (slope < 0.1 || kind === "door") ? [{ name, room, wall, along, away: away + slope, length: line.length }] : [];
    })).sort((p, q) => p.away - q.away)[0];
    if (!best) continue;
    const { name, room, wall, along, length } = best;
    const style = kind !== "door" || width <= 1.4 ? undefined : width > 2 && /garage|carport/i.test(name) ? "garage" : "sliding";
    const size = fitFeature({ ...FEATURE_DEFAULTS[kind], ...(style && STYLE_SIZES[style]), width: cm(width), position: cm(along) }, length, room.height);
    const taken = (room.features ?? []).some(other => other.wall === wall && Math.abs(other.position - size.position) < (other.width + size.width) / 2);
    if (!taken) room.features = [...(room.features ?? []), { id: newId(), type: kind, wall, ...size, ...(style && { style }) } satisfies WallFeature];
  }

  if (!built.length) return [];
  const left = Math.min(...built.map(({ room }) => room.position!.x)), top = Math.min(...built.map(({ room }) => room.position!.z));
  return built.map(data => ({ ...data, room: { ...data.room, position: { x: cm(data.room.position!.x - left + at.x), z: cm(data.room.position!.z - top + at.z) } } satisfies Room }));
}

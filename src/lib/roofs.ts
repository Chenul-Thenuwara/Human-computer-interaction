import { bounds, convexPieces, coverWithRects, intersect, isSquare, offset, type Point as PlanPoint } from "./polygon";

export type RoofStyle = "none" | "flat" | "gable" | "hip" | "shed" | "gambrel" | "mansard" | "saltbox" | "butterfly";
export type RoofMaterial = "tile" | "slate" | "shingle" | "metal" | "thatch" | "smooth";

export type RoofEdge = "none" | "parapet" | "glass" | "bars";

export interface Roof {
  style: RoofStyle;
  /** Slope in degrees */
  pitch?: number;
  /** How far the roof reaches past the walls, in metres */
  overhang?: number;
  material?: RoofMaterial;
  color?: string;
  /** Quarter turns, for roofs that look different from each side */
  turn?: number;
  /** Along the edge of a flat roof */
  edge?: RoofEdge;
}

type Point = [x: number, y: number, z: number];

interface StyleInfo {
  label: string;
  /** Usual slope; missing when the roof has none */
  pitch?: number;
  maxPitch?: number;
  turns?: boolean;
}

export const ROOF_STYLES: Record<RoofStyle, StyleInfo> = {
  gable: { label: "Gable", pitch: 30, maxPitch: 60, turns: true },
  hip: { label: "Hip", pitch: 25, maxPitch: 60 },
  shed: { label: "Shed", pitch: 12, maxPitch: 45, turns: true },
  gambrel: { label: "Gambrel", pitch: 25, maxPitch: 40, turns: true },
  mansard: { label: "Mansard", pitch: 15, maxPitch: 35 },
  saltbox: { label: "Saltbox", pitch: 40, maxPitch: 60, turns: true },
  butterfly: { label: "Butterfly", pitch: 12, maxPitch: 30, turns: true },
  flat: { label: "Flat" },
  none: { label: "No roof" },
};

export const ROOF_MATERIALS: Record<RoofMaterial, string> = {
  tile: "Clay tiles", slate: "Slate", shingle: "Shingles", metal: "Metal sheets", thatch: "Thatch", smooth: "Smooth concrete",
};

export const ROOF_EDGES: Record<RoofEdge, string> = { none: "Plain edge", parapet: "Raised wall", glass: "Glass railing", bars: "Metal railing" };

export const MIN_PITCH = 5;
export const MAX_OVERHANG = 1.2;
const STEEP = 68;

/** Fills in everything the designer hasn't chosen. */
export function roofSettings(roof: Roof | undefined): Required<Roof> {
  const style = roof?.style && roof.style in ROOF_STYLES ? roof.style : "flat";
  const { pitch = 0, maxPitch = 0 } = ROOF_STYLES[style];
  return {
    style,
    pitch: pitch && Math.min(Math.max(roof?.pitch ?? pitch, MIN_PITCH), maxPitch),
    overhang: Math.min(Math.max(roof?.overhang ?? (style === "flat" ? 0.15 : 0.35), 0), MAX_OVERHANG),
    material: roof?.material ?? (style === "flat" ? "smooth" : "tile"),
    color: roof?.color ?? (style === "flat" ? "#8d8f8c" : "#a4553d"),
    turn: roof?.turn ?? 0,
    edge: (style === "flat" && roof?.edge) || "none",
  };
}

export interface RoofShape {
  /** Sloping faces, which get the roof covering */
  covering: Point[][];
  /** Upright faces that close the gaps under the slopes, such as gable ends */
  walls: Point[][];
}

export interface Limits { left: number; right: number; front: number; back: number }

const slope = (degrees: number) => Math.tan((degrees * Math.PI) / 180);

/** Cuts a flat, convex face where it passes a limit. */
function clip(face: Point[], axis: 0 | 2, limit: number, keepBelow: boolean): Point[] {
  const inside = (p: Point) => (keepBelow ? p[axis] <= limit + 1e-6 : p[axis] >= limit - 1e-6);
  return face.flatMap((point, index) => {
    const next = face[(index + 1) % face.length];
    const result: Point[] = inside(point) ? [point] : [];
    if (inside(point) !== inside(next)) {
      const t = (limit - point[axis]) / (next[axis] - point[axis]);
      result.push([0, 1, 2].map(i => point[i] + (next[i] - point[i]) * t) as Point);
    }
    return result;
  });
}

/** Height of the roof at points across the house, from one wall to the other. */
function crossSection(style: RoofStyle, span: number, pitch: number): [across: number, height: number][] {
  const half = span / 2;
  const rise = slope(pitch);
  switch (style) {
    case "shed": return [[-half, 0], [half, span * rise]];
    case "butterfly": return [[-half, half * rise], [0, 0], [half, half * rise]];
    case "saltbox": return [[-half, 0], [-half + span / 3, (span / 3) * rise], [half, 0]];
    case "gambrel": {
      const knee = span * 0.16;
      const kneeHeight = knee * slope(Math.min(pitch + 35, STEEP));
      return [[-half, 0], [-half + knee, kneeHeight], [0, kneeHeight + (half - knee) * rise], [half - knee, kneeHeight], [half, 0]];
    }
    default: return [[-half, 0], [0, half * rise], [half, 0]];
  }
}

/**
 * Builds a roof over a rectangle of `width` by `length`, centred on zero, where zero height is the top of the walls.
 * `limits` can stop the overhang on some sides, for example where another room joins on.
 */
export function buildRoof(roof: Roof | undefined, width: number, length: number, limits?: Partial<Limits>): RoofShape {
  const { style, pitch, overhang, turn } = roofSettings(roof);
  if (style === "none") return { covering: [], walls: [] };

  const turns = ROOF_STYLES[style].turns ? turn % 4 : 0;
  const ridgeAlongX = (width >= length) === (turns % 2 === 0);
  const run = ridgeAlongX ? width : length;
  const span = ridgeAlongX ? length : width;
  const flip = turns >= 2 ? -1 : 1;
  const place = (along: number, y: number, across: number): Point => (ridgeAlongX ? [along, y, across * flip] : [across * flip, y, along]);

  let covering: Point[][] = [];
  const walls: Point[][] = [];

  if (style === "flat") {
    const x = width / 2 + overhang;
    const z = length / 2 + overhang;
    covering = [[[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]]];
  } else if (style === "hip" || style === "mansard") {
    // Rings of the same rectangle, shrinking as they rise until they meet at the ridge
    const rings: [inset: number, y: number][] = [];
    if (style === "hip") {
      rings.push([-overhang, -overhang * slope(pitch)], [span / 2, (span / 2) * slope(pitch)]);
    } else {
      const lower = slope(STEEP);
      const eave = Math.min(overhang, 0.2);
      const inset = Math.min(span * 0.15, 1);
      rings.push([-eave, -eave * lower], [inset, inset * lower], [span / 2, inset * lower + (span / 2 - inset) * slope(pitch)]);
    }
    rings.slice(1).forEach(([inset, y], index) => {
      const [outerInset, outerY] = rings[index];
      const corners = (i: number, height: number) =>
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => place(a * (run / 2 - i), height, b * (span / 2 - i)));
      const outer = corners(outerInset, outerY);
      const inner = corners(inset, y);
      outer.forEach((_, side) => {
        const next = (side + 1) % 4;
        covering.push([outer[side], outer[next], inner[next], inner[side]]);
      });
    });
  } else {
    const section = crossSection(style, span, pitch);
    // Steep lower slopes would reach far down the wall, so they stick out less
    const eave = style === "gambrel" ? Math.min(overhang, 0.2) : overhang;
    const extend = ([x, y]: [number, number], [nextX, nextY]: [number, number]): [number, number] => {
      const out = Math.sign(x - nextX) * eave;
      return [x + out, y + (out * (y - nextY)) / (x - nextX)];
    };
    const line = [extend(section[0], section[1]), ...section.slice(1, -1), extend(section[section.length - 1], section[section.length - 2])];
    const end = run / 2 + overhang;
    line.slice(1).forEach(([x, y], i) => {
      const [previousX, previousY] = line[i];
      covering.push([place(-end, previousY, previousX), place(end, previousY, previousX), place(end, y, x), place(-end, y, x)]);
    });
    for (const at of [-run / 2, run / 2]) {
      section.slice(1).forEach(([x, y], i) => {
        const [previousX, previousY] = section[i];
        walls.push([place(at, 0, previousX), place(at, 0, x), place(at, y, x), place(at, previousY, previousX)]);
      });
    }
    for (const [x, y] of [section[0], section[section.length - 1]]) {
      if (y > 0.01) walls.push([place(-run / 2, 0, x), place(run / 2, 0, x), place(run / 2, y, x), place(-run / 2, y, x)]);
    }
  }

  const { left = Infinity, right = Infinity, front = Infinity, back = Infinity } = limits ?? {};
  const edges = [[0, -width / 2 - left, false], [0, width / 2 + right, true], [2, -length / 2 - front, false], [2, length / 2 + back, true]] as const;
  covering = edges
    .reduce((faces, [axis, limit, keepBelow]) => (Number.isFinite(limit) ? faces.map(face => clip(face, axis, limit, keepBelow)) : faces), covering)
    .filter(face => face.length >= 3);
  return { covering, walls };
}

/** The outside of one room, clockwise on the plan, and which of its walls are free to have a roof reaching past them. */
export interface RoofBase { corners: PlanPoint[]; open: boolean[] }

/** These look right as wings that run into each other. The others are one shape, cut to fit. */
const WINGED: RoofStyle[] = ["gable", "hip", "gambrel", "mansard"];

/** Builds a roof over rooms of any shape, in plan coordinates, where zero height is the top of the walls. */
export function buildShapedRoof(roof: Roof | undefined, bases: RoofBase[]): RoofShape {
  const { style, overhang } = roofSettings(roof);
  if (style === "none" || bases.length === 0) return { covering: [], walls: [] };
  const over = (x: number, z: number, width: number, length: number): RoofShape => {
    const shape = buildRoof(roof, width, length);
    const move = (face: Point[]) => face.map(([px, y, pz]): Point => [px + x + width / 2, y, pz + z + length / 2]);
    return { covering: shape.covering.map(move), walls: shape.walls.map(move) };
  };
  // The roof reaches past the walls, but never over a room next door
  const edges = bases.flatMap(({ corners, open }) => convexPieces(offset(corners, open.map(free => (free ? overhang : 0)))));
  const cut = (faces: Point[][]) => faces.flatMap(face => edges.flatMap(piece => {
    const part = intersect(face.map(([x, h, y]) => ({ x, y, h })), piece);
    return part ? [part.map(({ x, y, h = 0 }): Point => [x, h, y])] : [];
  }));

  if (WINGED.includes(style) && bases.every(({ corners }) => isSquare(corners))) {
    const wings = coverWithRects(bases.flatMap(({ corners }) => convexPieces(corners))).map(({ x, z, width, length }) => over(x, z, width, length));
    return { covering: cut(wings.flatMap(wing => wing.covering)), walls: wings.flatMap(wing => wing.walls) };
  }

  const { left, top, right, bottom } = bounds(bases.flatMap(({ corners }) => corners));
  const { covering } = over(left, top, right - left, bottom - top);
  // Fill in between the top of each outside wall and the roof above it
  const walls = bases.flatMap(({ corners, open }) => corners.flatMap((a, i) => {
    if (!open[i]) return [];
    const b = corners[(i + 1) % corners.length];
    return covering.flatMap(face => {
      const span = under(face, a, b);
      if (!span || Math.max(span[0][1], span[1][1]) < 0.01) return [];
      const [p, q] = span;
      return [[[p[0], 0, p[2]], [q[0], 0, q[2]], q, p] as Point[]];
    });
  }));
  return { covering: cut(covering), walls };
}

/** The stretch of a line that a flat face lies above, with the face's height at both ends. */
function under(face: Point[], a: PlanPoint, b: PlanPoint): [Point, Point] | null {
  let [from, to] = [0, 1];
  const turning = Math.sign(face.reduce((sum, [x, , z], i) => { const [nx, , nz] = face[(i + 1) % face.length]; return sum + x * nz - nx * z; }, 0));
  for (let i = 0; i < face.length; i++) {
    const [x, , z] = face[i], [nx, , nz] = face[(i + 1) % face.length];
    const side = (p: PlanPoint) => turning * ((nx - x) * (p.y - z) - (nz - z) * (p.x - x));
    const [start, end] = [side(a), side(b)];
    if (start < 0 && end < 0) return null;
    if (start < 0) from = Math.max(from, start / (start - end));
    else if (end < 0) to = Math.min(to, start / (start - end));
  }
  if (to - from < 1e-6) return null;
  // Solve the plane through the face for its height
  const [o, ...rest] = face;
  for (let i = 0; i < rest.length - 1; i++) {
    const [u, v] = [rest[i], rest[i + 1]].map(p => p.map((value, axis) => value - o[axis]));
    const det = u[0] * v[2] - u[2] * v[0];
    if (Math.abs(det) < 1e-8) continue;
    const at = (t: number): Point => {
      const [x, z] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
      const [dx, dz] = [x - o[0], z - o[2]];
      const [s1, s2] = [(dx * v[2] - dz * v[0]) / det, (u[0] * dz - u[2] * dx) / det];
      return [x, Math.max(0, o[1] + s1 * u[1] + s2 * v[1]), z];
    };
    return [at(from), at(to)];
  }
  return null;
}

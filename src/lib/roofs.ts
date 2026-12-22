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

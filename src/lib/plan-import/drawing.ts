import type { Point } from "../polygon";

export interface PlanLine {
  a: Point; b: Point;
  layer: string;
  /** Part of an arc, such as the swing of a door */
  curve?: boolean;
  /** Drawn thickness in the drawing's units, when it has one */
  thick?: number;
  order?: number;
}
/** A filled shape. Several rings cut holes in each other. */
export interface PlanArea {
  rings: Point[][]; layer: string;
  /** White paint, which hides whatever was drawn before it. `order` says what came first */
  covers?: boolean;
  order?: number;
}
export interface PlanText { at: Point; text: string }
/** A door or window the file itself calls by name. */
export interface PlanMark { kind: "door" | "window"; from: Point; to: Point }
/** A photo or scan, one brightness per pixel. */
export interface PlanPicture { width: number; height: number; grey: Uint8Array; /** Where pixel (x, y) lies in the drawing */ place: Matrix }

/** What every kind of file is turned into. Y runs downwards, as on the plan. */
export interface PlanDrawing {
  lines: PlanLine[];
  areas: PlanArea[];
  texts: PlanText[];
  marks: PlanMark[];
  picture?: PlanPicture;
  /** Metres in one drawing unit, or null when the file doesn't say */
  metres: number | null;
  /** Points per inch on paper, for files that have a paper size */
  paperUnit?: number;
}

export class PlanFileError extends Error {}

/** [a, b, c, d, e, f]: x' = ax + cy + e, y' = bx + dy + f */
export type Matrix = readonly [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
export const apply = ([a, b, c, d, e, f]: Matrix, { x, y }: Point): Point => ({ x: a * x + c * y + e, y: b * x + d * y + f });
/** Does `first`, then `second`. */
export const chain = (first: Matrix, second: Matrix): Matrix => [
  first[0] * second[0] + first[1] * second[2], first[0] * second[1] + first[1] * second[3],
  first[2] * second[0] + first[3] * second[2], first[2] * second[1] + first[3] * second[3],
  first[4] * second[0] + first[5] * second[2] + second[4], first[4] * second[1] + first[5] * second[3] + second[5],
];
/** How much a matrix enlarges things. */
export const enlargement = (m: Matrix) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

const WALL = /wall|mauer|w[aä]nd|\bmur|muro|muri|pared|parete|v[aä]gg|\bwal\b/i;
const WINDOW = /wind|glaz|fenster|fen[eê]tre|ventana|finestra|f[oö]nster/i;
const DOOR = /door|t[uü]r\b|t[uü]ren|porte|puerta|porta|d[oö]rr/i;
const OTHER = /dim|text|anno|furn|m[oö]b|meub|muebl|hatch|elec|lamp|light|plumb|grid|axis|axes|title|border|fixt|sanit|stair|trepp|plant|tree|roof|ceil|defpoints/i;
export const isWindowName = (name: string) => WINDOW.test(name);
export const isDoorName = (name: string) => DOOR.test(name) && !WINDOW.test(name);

export const layersOf = ({ lines, areas }: PlanDrawing) => [...new Set([...lines, ...areas.filter(({ covers }) => !covers)].map(({ layer }) => layer))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

/** Which layers probably hold the walls: those that say so, or else everything that doesn't look like something different. */
export function wallLayers(drawing: PlanDrawing): string[] {
  const layers = layersOf(drawing);
  const count = new Map<string, number>();
  for (const { layer } of [...drawing.lines, ...drawing.areas.filter(({ covers }) => !covers)]) count.set(layer, (count.get(layer) ?? 0) + 1);
  const named = layers.filter(layer => WALL.test(layer) && !OTHER.test(layer) && !DOOR.test(layer) && !WINDOW.test(layer) && count.get(layer)! >= 4);
  if (named.length) return named;
  const likely = layers.filter(layer => !OTHER.test(layer) && !DOOR.test(layer) && !WINDOW.test(layer) && !/dashed|pale/i.test(layer));
  return likely.length ? likely : layers;
}

export function drawingBounds({ lines, areas, picture }: PlanDrawing) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = ({ x, y }: Point) => { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); };
  for (const { a, b } of lines) { add(a); add(b); }
  for (const { rings, covers } of areas) if (!covers) for (const ring of rings) ring.forEach(add);
  if (picture) for (const [x, y] of [[0, 0], [picture.width, 0], [0, picture.height], [picture.width, picture.height]]) add(apply(picture.place, { x, y }));
  return { left, top, right, bottom };
}

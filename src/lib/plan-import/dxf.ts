import type { Point } from "../polygon";
import { apply, chain, IDENTITY, isDoorName, isWindowName, PlanFileError, type Matrix, type PlanArea, type PlanDrawing, type PlanLine, type PlanMark, type PlanText } from "./drawing";

type Pair = [code: number, value: string];
interface Entity { type: string; pairs: Pair[]; /** Corners of an old-style polyline */ vertices: Entity[] }

/** Metres in one unit of $INSUNITS. */
const UNITS: Record<number, number> = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 10: 0.9144, 14: 0.1 };
const MAX_LINES = 400_000;

const value = ({ pairs }: Entity, code: number) => pairs.find(([other]) => other === code)?.[1];
const number = (entity: Entity, code: number, missing = 0) => { const text = value(entity, code); const found = text === undefined ? NaN : Number(text); return Number.isFinite(found) ? found : missing; };
const point = (entity: Entity, code: number): Point => ({ x: number(entity, code), y: number(entity, code + 10) });

function readPairs(text: string): Pair[] {
  const rows = text.split(/\r\n|\r|\n/);
  const pairs: Pair[] = [];
  for (let i = 0; i + 1 < rows.length; i += 2) {
    const code = Number(rows[i]);
    if (!Number.isInteger(code)) throw new PlanFileError("This DXF file is damaged and can't be read.");
    pairs.push([code, rows[i + 1].trim()]);
  }
  return pairs;
}

/** Groups code/value pairs into entities, each starting with code 0. */
function readEntities(pairs: Pair[]): Entity[] {
  const list: Entity[] = [];
  let polyline: Entity | null = null;
  for (const pair of pairs) {
    if (pair[0] !== 0) { (polyline?.vertices.at(-1) ?? list.at(-1))?.pairs.push(pair); continue; }
    const entity: Entity = { type: pair[1], pairs: [], vertices: [] };
    if (polyline && pair[1] === "VERTEX") { polyline.vertices.push(entity); continue; }
    polyline = null;
    if (pair[1] === "SEQEND") continue;
    list.push(entity);
    if (pair[1] === "POLYLINE") polyline = entity;
  }
  return list;
}

function arc(centre: Point, radius: number, from: number, to: number): Point[] {
  const turn = to > from ? to - from : to - from + Math.PI * 2;
  const steps = Math.max(4, Math.ceil(turn / (Math.PI / 16)));
  return Array.from({ length: steps + 1 }, (_, i) => { const angle = from + (turn * i) / steps; return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius }; });
}

/** The arc between two corners of a polyline. The bulge is the tangent of a quarter of its angle. */
function bulgeArc(a: Point, b: Point, bulge: number): Point[] {
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  if (!chord) return [a, b];
  const radius = (chord * (1 + bulge * bulge)) / (4 * bulge);
  const away = (1 - bulge * bulge) / (4 * bulge);
  const centre = { x: (a.x + b.x) / 2 - (b.y - a.y) * away, y: (a.y + b.y) / 2 + (b.x - a.x) * away };
  const angle = (p: Point) => Math.atan2(p.y - centre.y, p.x - centre.x);
  return bulge > 0 ? arc(centre, Math.abs(radius), angle(a), angle(b)) : arc(centre, Math.abs(radius), angle(b), angle(a)).reverse();
}

const RADIANS = Math.PI / 180;
const plainText = (text: string) => text.replace(/\\P/g, " ").replace(/\\[A-Za-z][^;\\]*;/g, "").replace(/[{}]/g, "").replace(/%%\w/g, "").replace(/\s+/g, " ").trim();

/** Reads the lines of an AutoCAD DXF file, in the drawing's own units. */
export function parseDxf(text: string): PlanDrawing {
  if (text.startsWith("AutoCAD Binary DXF")) throw new PlanFileError("This is a binary DXF file. Please save it as a normal (ASCII) DXF.");
  if (/^AC10\d\d/.test(text)) throw new PlanFileError("This is a DWG file. Please save it as DXF first.");
  const pairs = readPairs(text);
  const sections = new Map<string, Pair[]>();
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i][0] !== 0 || pairs[i][1] !== "SECTION") continue;
    const start = i + 2;
    while (i < pairs.length && !(pairs[i][0] === 0 && pairs[i][1] === "ENDSEC")) i++;
    sections.set(pairs[start - 1]?.[1] ?? "", pairs.slice(start, i));
  }
  if (!sections.has("ENTITIES")) throw new PlanFileError("This file doesn't look like a DXF drawing.");

  const header = sections.get("HEADER") ?? [];
  const units = header.findIndex(([code, name]) => code === 9 && name === "$INSUNITS");
  const hidden = new Set(readEntities(sections.get("TABLES") ?? [])
    .filter(entity => entity.type === "LAYER" && (number(entity, 62, 7) < 0 || number(entity, 70) & 1))
    .map(entity => value(entity, 2) ?? ""));

  const blocks = new Map<string, { base: Point; entities: Entity[] }>();
  let block: { base: Point; entities: Entity[] } | null = null;
  for (const entity of readEntities(sections.get("BLOCKS") ?? [])) {
    if (entity.type === "BLOCK") blocks.set(value(entity, 2) ?? "", block = { base: point(entity, 10), entities: [] });
    else if (entity.type === "ENDBLK") block = null;
    else block?.entities.push(entity);
  }

  const lines: PlanLine[] = [], areas: PlanArea[] = [], texts: PlanText[] = [], marks: PlanMark[] = [];

  const draw = (entity: Entity, matrix: Matrix, parentLayer: string | null, depth: number) => {
    // Things on paper sheets, and hidden things
    if (number(entity, 67) === 1 || number(entity, 60) === 1) return;
    const own = value(entity, 8) ?? "0";
    const layer = own === "0" && parentLayer ? parentLayer : own;
    if (hidden.has(layer) || lines.length > MAX_LINES) return;
    // A negative extrusion direction mirrors flat shapes
    const m = number(entity, 230, 1) < 0 && entity.type !== "LINE" ? chain([-1, 0, 0, 1, 0, 0], matrix) : matrix;
    const path = (points: Point[], curve = false) => points.slice(1).forEach((b, i) => lines.push({ a: apply(m, points[i]), b: apply(m, b), layer, ...(curve && { curve }) }));
    const corners = (list: { at: Point; bulge: number }[], closed: boolean) => list.forEach(({ at, bulge }, i) => {
      if (i === list.length - 1 && !closed) return;
      const to = list[(i + 1) % list.length].at;
      if (Math.abs(bulge) > 1e-4) path(bulgeArc(at, to, bulge), true); else path([at, to]);
    });

    switch (entity.type) {
      case "LINE": return path([point(entity, 10), point(entity, 11)]);
      case "LWPOLYLINE": {
        const list: { at: Point; bulge: number }[] = [];
        for (const [code, text] of entity.pairs) {
          if (code === 10) list.push({ at: { x: Number(text), y: 0 }, bulge: 0 });
          else if (code === 20 && list.length) list.at(-1)!.at.y = Number(text);
          else if (code === 42 && list.length) list.at(-1)!.bulge = Number(text);
        }
        return corners(list, !!(number(entity, 70) & 1));
      }
      case "POLYLINE": return number(entity, 70) & 0b1110000 ? undefined : corners(entity.vertices.map(vertex => ({ at: point(vertex, 10), bulge: number(vertex, 42) })), !!(number(entity, 70) & 1));
      case "ARC": return path(arc(point(entity, 10), number(entity, 40), number(entity, 50) * RADIANS, number(entity, 51) * RADIANS), true);
      case "CIRCLE": return path(arc(point(entity, 10), number(entity, 40), 0, Math.PI * 2), true);
      case "ELLIPSE": {
        const centre = point(entity, 10), long = point(entity, 11), ratio = number(entity, 40, 1);
        return path(arc({ x: 0, y: 0 }, 1, number(entity, 41), number(entity, 42, Math.PI * 2)).map(({ x, y }) => ({ x: centre.x + long.x * x - long.y * ratio * y, y: centre.y + long.y * x + long.x * ratio * y })), true);
      }
      case "SOLID": case "TRACE": {
        // The last two corners of a solid are stored crosswise
        const [a, b, c, d] = [10, 11, 12, 13].map(code => apply(m, point(entity, code)));
        areas.push({ rings: [[a, b, d, c]], layer });
        return;
      }
      case "TEXT": case "MTEXT": {
        const written = plainText(entity.pairs.filter(([code]) => code === 3 || code === 1).map(([, part]) => part).join(""));
        if (written) texts.push({ at: apply(m, point(entity, 10)), text: written });
        return;
      }
      case "INSERT": {
        const name = value(entity, 2) ?? "";
        const found = blocks.get(name);
        if (!found || depth > 8) return;
        const angle = number(entity, 50) * RADIANS, [sx, sy] = [number(entity, 41, 1), number(entity, 42, 1)], at = point(entity, 10);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const first = lines.length;
        for (let row = 0; row < Math.min(number(entity, 71, 1), 100); row++) for (let column = 0; column < Math.min(number(entity, 70, 1), 100); column++) {
          const [dx, dy] = [column * number(entity, 44), row * number(entity, 45)];
          const place: Matrix = [cos * sx, sin * sx, -sin * sy, cos * sy, at.x + cos * dx - sin * dy, at.y + sin * dx + cos * dy];
          const inside = chain(chain([1, 0, 0, 1, -found.base.x, -found.base.y], place), m);
          found.entities.forEach(child => draw(child, inside, layer, depth + 1));
        }
        const kind = isWindowName(name) || isWindowName(layer) ? "window" : isDoorName(name) || isDoorName(layer) ? "door" : null;
        if (kind && depth === 0) {
          // The longest straight line runs along the wall in a window, and is as long as the opening in a door
          const longest = lines.slice(first).filter(line => !line.curve).sort((p, q) => Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) - Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y))[0];
          if (longest) marks.push({ kind, from: longest.a, to: longest.b });
        }
        return;
      }
    }
  };
  // DXF measures upwards, the plan downwards
  const flip: Matrix = [1, 0, 0, -1, 0, 0];
  readEntities(sections.get("ENTITIES")!).forEach(entity => draw(entity, chain(IDENTITY, flip), null, 0));
  if (!lines.length && !areas.length) throw new PlanFileError("There are no lines in this drawing.");
  return { lines, areas, texts, marks, metres: metresPerUnit(lines, units < 0 ? 0 : Number(header[units + 1]?.[1])) };
}

/** The stated unit if it gives a building of a believable size, or else the usual unit that does. */
function metresPerUnit(lines: PlanLine[], stated: number): number | null {
  // The middle 96% of the ends, so one stray line far away doesn't count
  const spread = (key: "x" | "y") => { const all = lines.flatMap(({ a, b }) => [a[key], b[key]]).sort((p, q) => p - q); return all[Math.floor(all.length * 0.98)] - all[Math.floor(all.length * 0.02)]; };
  const size = Math.max(spread("x"), spread("y"));
  const believable = (metres: number) => size * metres >= 3 && size * metres <= 150;
  if (UNITS[stated] && believable(UNITS[stated])) return UNITS[stated];
  return [0.001, 1, 0.01, 0.0254].find(metres => size * metres >= 5 && size * metres <= 80) ?? null;
}

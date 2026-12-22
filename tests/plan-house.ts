import { deflateSync } from "node:zlib";
import type { Point } from "@/lib/polygon";

/** A made-up house of 12 × 9 m with known sizes, drawn the way CAD programs, PDF writers and scanners do. */
export const ROOMS: { name: string; corners: [number, number][] }[] = [
  { name: "Living room", corners: [[0.3, 0.3], [6.3, 0.3], [6.3, 5], [4, 5], [4, 8.7], [0.3, 8.7]] },
  { name: "Kitchen", corners: [[6.4, 0.3], [11.7, 0.3], [11.7, 4], [6.4, 4]] },
  { name: "Hall", corners: [[6.4, 4.1], [11.7, 4.1], [11.7, 5.2], [6.4, 5.2]] },
  { name: "Bathroom", corners: [[4.1, 5.1], [6.3, 5.1], [6.3, 8.7], [4.1, 8.7]] },
  { name: "Bedroom", corners: [[6.4, 5.3], [11.7, 5.3], [11.7, 8.7], [6.4, 8.7]] },
];
type Rect = [x0: number, y0: number, x1: number, y1: number];
export const DOORS: Rect[] = [[6.3, 4.2, 6.4, 5], [8, 4, 8.9, 4.1], [8, 5.2, 8.9, 5.3], [4, 6, 4.1, 6.8], [11.7, 4.2, 12, 5.1]];
export const WINDOWS: Rect[] = [[2, 0, 3.6, 0.3], [8, 0, 9.5, 0.3], [8, 8.7, 10, 9], [0, 3, 0.3, 4.4]];

const between = (v: number, a: number, b: number) => v > a && v < b;
const inRect = (x: number, y: number, [x0, y0, x1, y1]: Rect) => between(x, x0, x1) && between(y, y0, y1);
const inRoom = (x: number, y: number) => ROOMS.some(({ corners, name }) => (name === "Living room" ? inRect(x, y, [0.3, 0.3, 6.3, 5]) || inRect(x, y, [0.3, 4.9, 4, 8.7]) : inRect(x, y, [corners[0][0], corners[0][1], corners[2][0], corners[2][1]])));
export const isWall = (x: number, y: number) => inRect(x, y, [0, 0, 12, 9]) && !inRoom(x, y) && ![...DOORS, ...WINDOWS].some(rect => inRect(x, y, rect));

type Line = [x0: number, y0: number, x1: number, y1: number];
/** The faces of every wall. */
export function wallFaces(): Line[] {
  const every = [...DOORS, ...WINDOWS, [0, 0, 12, 9] as Rect];
  const list = (own: number[]) => [...new Set(own)].sort((a, b) => a - b);
  const xs = list([...every.flatMap(([a, , b]) => [a, b]), ...ROOMS.flatMap(({ corners }) => corners.map(([x]) => x))]);
  const ys = list([...every.flatMap(([, a, , b]) => [a, b]), ...ROOMS.flatMap(({ corners }) => corners.map(([, y]) => y))]);
  const full = (i: number, j: number) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 && isWall((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2);
  const lines: Line[] = [];
  const collect = (outer: number[], inner: number[], differs: (o: number, i: number) => boolean, make: (o: number, a: number, b: number) => Line) => outer.forEach((at, o) => {
    let start = -1;
    for (let i = 0; i < inner.length; i++) {
      const on = i < inner.length - 1 && differs(o, i);
      if (on && start < 0) start = i;
      if (!on && start >= 0) { lines.push(make(at, inner[start], inner[i])); start = -1; }
    }
  });
  collect(ys, xs, (j, i) => full(i, j) !== full(i, j - 1), (y, a, b) => [a, y, b, y]);
  collect(xs, ys, (i, j) => full(i, j) !== full(i - 1, j), (x, a, b) => [x, a, x, b]);
  return lines;
}
const box = ([x0, y0, x1, y1]: Rect): Line[] => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
/** Glass and frames: three lines along the opening. */
export const glass = (): Line[] => WINDOWS.flatMap(([x0, y0, x1, y1]): Line[] => (x1 - x0 > y1 - y0 ? [[x0, y0, x1, y0], [x0, (y0 + y1) / 2, x1, (y0 + y1) / 2], [x0, y1, x1, y1]] : [[x0, y0, x0, y1], [(x0 + x1) / 2, y0, (x0 + x1) / 2, y1], [x1, y0, x1, y1]]));
/** A worktop and a bed against walls, and a table with chairs in the middle of a room. */
export const furniture = (): Line[] => [
  [6.4, 0.9, 11.1, 0.9], [11.1, 0.9, 11.1, 0.3], ...box([7, 0.35, 7.8, 0.85]),
  ...box([8.2, 6.7, 9.8, 8.7]), ...box([8.3, 8.1, 8.9, 8.6]), ...box([9.1, 8.1, 9.7, 8.6]),
  ...box([2, 5.5, 3.2, 7.3]), ...box([1.5, 5.7, 1.9, 6.1]), ...box([1.5, 6.6, 1.9, 7]),
];
/** Doors standing open, as [hinge, end of the leaf, end of the opening]. */
export const swings: [Point, Point, Point][] = [
  [{ x: 8, y: 4 }, { x: 8, y: 3.1 }, { x: 8.9, y: 4 }], [{ x: 8, y: 5.3 }, { x: 8, y: 6.2 }, { x: 8.9, y: 5.3 }],
  [{ x: 4.1, y: 6 }, { x: 4.9, y: 6 }, { x: 4.1, y: 6.8 }], [{ x: 11.7, y: 4.2 }, { x: 10.8, y: 4.2 }, { x: 11.7, y: 5.1 }], [{ x: 6.3, y: 4.2 }, { x: 5.5, y: 4.2 }, { x: 6.3, y: 5 }],
];
const quarter = ([hinge, leaf, end]: (typeof swings)[number]) => Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * (Math.PI / 2); return { x: hinge.x + (leaf.x - hinge.x) * Math.cos(t) + (end.x - hinge.x) * Math.sin(t), y: hinge.y + (leaf.y - hinge.y) * Math.cos(t) + (end.y - hinge.y) * Math.sin(t) }; });

/** `layers` gives every kind of thing its own layer, as a tidy drawing does. */
export function toDxf({ unit = 0.001, code = 4, turn = 0, layers = true } = {}): string {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const at = (x: number, y: number) => { const [px, py] = [x * cos - y * sin + 40, x * sin + y * cos + 25]; return [px / unit, -py / unit]; };
  const out: (string | number)[] = [0, "SECTION", 2, "HEADER", 9, "$INSUNITS", 70, code, 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES"];
  const layer = (name: string) => (layers ? name : "0");
  const line = (name: string, [x0, y0, x1, y1]: Line) => { const [a, b] = [at(x0, y0), at(x1, y1)]; out.push(0, "LINE", 8, layer(name), 10, a[0], 20, a[1], 11, b[0], 21, b[1]); };
  wallFaces().forEach(one => line("A-WALL", one));
  glass().forEach(one => line("A-GLAZ", one));
  furniture().forEach(one => line("I-FURN", one));
  for (const [hinge, leaf, end] of swings) {
    line("A-DOOR", [hinge.x, hinge.y, leaf.x, leaf.y]);
    const [c, e, l] = [at(hinge.x, hinge.y), at(end.x, end.y), at(leaf.x, leaf.y)];
    const angle = (p: number[]) => (Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI;
    const [from, to] = [angle(e), angle(l)], anticlockwise = ((to - from + 360) % 360) < 180;
    out.push(0, "ARC", 8, layer("A-DOOR"), 10, c[0], 20, c[1], 40, Math.hypot(e[0] - c[0], e[1] - c[1]), 50, anticlockwise ? from : to, 51, anticlockwise ? to : from);
  }
  for (const { name, corners } of ROOMS) { const [x, y] = at(corners[0][0] + 0.4, corners[0][1] + 0.6); out.push(0, "TEXT", 8, layer("A-ANNO-TEXT"), 10, x, 20, y, 40, 200, 1, name); }
  // A dimension line outside
  line("A-DIMS", [0, -1, 12, -1]);
  out.push(0, "ENDSEC", 0, "EOF");
  return out.join("\r\n");
}

const POINTS = 72 / 0.0254;
/** At 1:100 on paper. `filled` draws walls solid; `packed` uses compressed streams and objects, as most programs do. */
export function toPdf({ filled = false, packed = false } = {}): Uint8Array {
  const k = POINTS / 100, p = (x: number, y: number) => `${(x * k + 60).toFixed(3)} ${(500 - y * k).toFixed(3)}`;
  const ops: string[] = ["0 G 0.5 w"];
  const line = ([x0, y0, x1, y1]: Line) => ops.push(`${p(x0, y0)} m ${p(x1, y1)} l S`);
  if (filled) {
    // One rectangle per row of wall, the way many exporters fill
    ops.push("0.1 g");
    const xs = [...new Set(wallFaces().flatMap(([a, , b]) => [a, b]))].sort((a, b) => a - b), ys = [...new Set(wallFaces().flatMap(([, a, , b]) => [a, b]))].sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) if (isWall((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) ops.push(`${p(xs[i], ys[j + 1])} ${((xs[i + 1] - xs[i]) * k).toFixed(3)} ${((ys[j + 1] - ys[j]) * k).toFixed(3)} re f`);
  } else wallFaces().forEach(line);
  ops.push("0.2 w");
  [...glass(), ...furniture()].forEach(line);
  for (const swing of swings) { line([swing[0].x, swing[0].y, swing[1].x, swing[1].y]); const arc = quarter(swing); ops.push(`${p(arc[0].x, arc[0].y)} m ${p(...bezier(swing)[0])} ${p(...bezier(swing)[1])} ${p(arc[12].x, arc[12].y)} c S`); }
  line([0, -0.8, 12, -0.8]);
  const content = Buffer.from(ops.join("\n"), "latin1");
  const objects: Record<number, string> = {
    1: "<< /Type /Catalog /Pages 2 0 R >>", 2: "<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 595 842] >>",
    3: "<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources << >> >>",
  };
  const data = packed ? deflateSync(content) : content;
  const parts: Buffer[] = [Buffer.from("%PDF-1.5\n")];
  const stream = (id: number, dict: string, bytes: Buffer) => parts.push(Buffer.from(`${id} 0 obj\n<< ${dict} /Length ${bytes.length}${packed ? " /Filter /FlateDecode" : ""} >>\nstream\n`), bytes, Buffer.from("\nendstream\nendobj\n"));
  stream(4, "", data);
  if (packed) {
    let offset = 0; const head: number[] = [];
    for (const [id, text] of Object.entries(objects)) { head.push(Number(id), offset); offset += text.length + 1; }
    const index = head.join(" ") + " ";
    stream(5, `/Type /ObjStm /N 3 /First ${index.length}`, deflateSync(Buffer.from(index + Object.values(objects).join(" "), "latin1")));
  } else for (const [id, text] of Object.entries(objects)) parts.push(Buffer.from(`${id} 0 obj\n${text}\nendobj\n`));
  parts.push(Buffer.from("%%EOF"));
  return new Uint8Array(Buffer.concat(parts));
}
function bezier([hinge, leaf, end]: (typeof swings)[number]): [[number, number], [number, number]] {
  const c = 0.5523, [u, v] = [{ x: leaf.x - hinge.x, y: leaf.y - hinge.y }, { x: end.x - hinge.x, y: end.y - hinge.y }];
  return [[leaf.x + v.x * c, leaf.y + v.y * c], [end.x + u.x * c, end.y + u.y * c]];
}

/** A scan: `perMetre` pixels to a metre, with a shadow across the page and grain. */
export function toPicture({ perMetre = 90, filled = true, shadow = true, border = 1 } = {}) {
  const width = Math.round((12 + border * 2) * perMetre), height = Math.round((9 + border * 2) * perMetre);
  const grey = new Uint8Array(width * height);
  let seed = 7; const grain = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 14; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const paper = shadow ? 245 - 80 * (x / width) : 245;
    const wall = filled && isWall((x + 0.5) / perMetre - border, (y + 0.5) / perMetre - border);
    grey[y * width + x] = Math.max(0, Math.min(255, (wall ? paper * 0.2 : paper) + grain()));
  }
  const line = ([x0, y0, x1, y1]: Line) => {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * perMetre * 2);
    for (let i = 0; i <= steps; i++) {
      const x = Math.round((x0 + ((x1 - x0) * i) / steps + border) * perMetre), y = Math.round((y0 + ((y1 - y0) * i) / steps + border) * perMetre);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (x + dx < width && y + dy < height) grey[(y + dy) * width + x + dx] = 60;
    }
  };
  if (!filled) wallFaces().forEach(line);
  [...glass(), ...furniture()].forEach(line);
  for (const swing of swings) { line([swing[0].x, swing[0].y, swing[1].x, swing[1].y]); const arc = quarter(swing); arc.slice(1).forEach((q, i) => line([arc[i].x, arc[i].y, q.x, q.y])); }
  return { width, height, grey };
}

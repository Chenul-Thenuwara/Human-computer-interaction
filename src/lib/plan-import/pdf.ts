import type { Point } from "../polygon";
import { apply, chain, enlargement, IDENTITY, PlanFileError, type Matrix, type PlanDrawing, type PlanPicture } from "./drawing";

/*
 * Reads what a floor plan needs from a PDF: lines, filled shapes, layers and scanned pictures.
 * Letters are left out. Names are kept with their slash, so they never mix up with other text.
 */
type Value = number | string | boolean | null | Value[] | Ref | Written | Dict;
interface Dict { [key: string]: Value }
class Ref { constructor(readonly id: number) {} }
class Written { constructor(readonly text: string) {} }
/** An instruction in a page, such as `l` for a line. */
class Word { constructor(readonly text: string) {} }
interface Stream { dict: Dict; bytes: Uint8Array }

const isDict = (value: unknown): value is Dict => !!value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Ref) && !(value instanceof Written);
const SPACE = /[\0\t\n\f\r ]/;
const END = /[\0\t\n\f\r ()<>[\]{}/%]/;

class Reader {
  constructor(readonly text: string, public at = 0) {}

  skip() {
    for (;;) {
      while (this.at < this.text.length && SPACE.test(this.text[this.at])) this.at++;
      if (this.text[this.at] !== "%") return;
      while (this.at < this.text.length && !/[\r\n]/.test(this.text[this.at])) this.at++;
    }
  }

  /** The next value or word, or undefined at the end. */
  next(): Value | Word | undefined {
    this.skip();
    const { text } = this;
    if (this.at >= text.length) return undefined;
    const c = text[this.at];
    if (c === "/") {
      const start = this.at++;
      while (this.at < text.length && !END.test(text[this.at])) this.at++;
      return text.slice(start, this.at).replace(/#([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    }
    if (c === "(") {
      let depth = 0; const start = this.at + 1;
      for (; this.at < text.length; this.at++) {
        if (text[this.at] === "\\") this.at++;
        else if (text[this.at] === "(") depth++;
        else if (text[this.at] === ")" && --depth === 0) break;
      }
      return new Written(text.slice(start, this.at++).replace(/\\([()\\])/g, "$1"));
    }
    if (c === "<" && text[this.at + 1] !== "<") {
      const end = text.indexOf(">", this.at);
      const hex = text.slice(this.at + 1, end < 0 ? text.length : end).replace(/\s/g, "");
      this.at = end < 0 ? text.length : end + 1;
      return new Written((hex.match(/../g) ?? []).map(pair => String.fromCharCode(parseInt(pair, 16))).join(""));
    }
    if (c === "<" || c === "[") {
      this.at += c === "<" ? 2 : 1;
      const list: Value[] = [];
      for (;;) {
        this.skip();
        if (this.at >= text.length) break;
        if (c === "[" ? text[this.at] === "]" : text.startsWith(">>", this.at)) { this.at += c === "[" ? 1 : 2; break; }
        const item = this.next();
        if (item instanceof Word) { if (item.text === "R" && typeof list.at(-2) === "number") { const [id] = list.splice(-2); list.push(new Ref(id as number)); } continue; }
        if (item !== undefined) list.push(item);
      }
      if (c === "[") return list;
      const dict: Dict = {};
      for (let i = 0; i + 1 < list.length; i += 2) if (typeof list[i] === "string") dict[list[i] as string] = list[i + 1];
      return dict;
    }
    const start = this.at++;
    if (END.test(c)) return new Word(c);
    while (this.at < text.length && !END.test(text[this.at])) this.at++;
    const word = text.slice(start, this.at);
    if (/^[+-]?(\d+\.?\d*|\.\d+)/.test(word)) return parseFloat(word);
    return word === "true" ? true : word === "false" ? false : word === "null" ? null : new Word(word);
  }
}

const latin = (bytes: Uint8Array) => { let text = ""; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return text; };

/** Unpacks data. PDF writers often leave stray bytes at the end, so whatever came out before an error is used. */
async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const parts: Uint8Array[] = [];
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); } } catch { /* See above */ }
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  parts.reduce((at, part) => { all.set(part, at); return at + part.length; }, 0);
  return all;
}

/** Undoes the row-by-row differences that make pictures and tables pack smaller. */
function unpredict(bytes: Uint8Array, perPixel: number, row: number): Uint8Array {
  const rows = Math.floor(bytes.length / (row + 1)), out = new Uint8Array(rows * row);
  for (let y = 0; y < rows; y++) {
    const kind = bytes[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const at = y * row + x, left = x >= perPixel ? out[at - perPixel] : 0, up = y ? out[at - row] : 0, corner = y && x >= perPixel ? out[at - row - perPixel] : 0;
      const guess = left + up - corner, [pl, pu, pc] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      out[at] = bytes[y * (row + 1) + 1 + x] + (kind === 1 ? left : kind === 2 ? up : kind === 3 ? (left + up) >> 1 : kind === 4 ? (pl <= pu && pl <= pc ? left : pu <= pc ? up : corner) : 0);
    }
  }
  return out;
}

class Pdf {
  private readonly places = new Map<number, Value | Stream>();
  encrypted = false;

  static async open(bytes: Uint8Array): Promise<Pdf> {
    const pdf = new Pdf(), text = latin(bytes);
    if (!text.slice(0, 1024).includes("%PDF-")) throw new PlanFileError("This file doesn't look like a PDF.");
    pdf.encrypted = /\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</.test(text);
    const starts = /(\d+)\s+\d+\s+obj\b/g;
    for (let match = starts.exec(text); match; match = starts.exec(text)) {
      const reader = new Reader(text, starts.lastIndex);
      const value = reader.next();
      if (value === undefined || value instanceof Word) continue;
      reader.skip();
      if (isDict(value) && text.startsWith("stream", reader.at)) {
        let start = reader.at + 6;
        if (text[start] === "\r") start++;
        if (text[start] === "\n") start++;
        const stated = value["/Length"];
        let end = typeof stated === "number" && /^\s*endstream/.test(text.slice(start + stated, start + stated + 20)) ? start + stated : text.indexOf("endstream", start);
        if (end < 0) end = text.length;
        pdf.places.set(Number(match[1]), { dict: value, bytes: bytes.subarray(start, end) });
        starts.lastIndex = end;
      } else {
        pdf.places.set(Number(match[1]), value);
        starts.lastIndex = reader.at;
      }
    }
    // Small objects packed together
    for (const stream of [...pdf.places.values()]) {
      if (!Pdf.isStream(stream) || stream.dict["/Type"] !== "/ObjStm") continue;
      const packed = new Reader(latin(await pdf.unpack(stream)));
      const first = Number(pdf.get(stream.dict["/First"])), count = Number(pdf.get(stream.dict["/N"]));
      const list = Array.from({ length: count }, () => [Number(packed.next()), Number(packed.next())]);
      for (const [id, offset] of list) {
        const value = new Reader(packed.text, first + offset).next();
        if (value !== undefined && !(value instanceof Word) && !pdf.places.has(id)) pdf.places.set(id, value);
      }
    }
    return pdf;
  }

  static isStream(value: unknown): value is Stream { return !!value && typeof value === "object" && "bytes" in value && value.bytes instanceof Uint8Array; }
  raw(value: Value | undefined): Value | Stream | undefined { return value instanceof Ref ? this.places.get(value.id) : value; }
  get(value: Value | undefined): Value | undefined { const found = this.raw(value); return Pdf.isStream(found) ? found.dict : found; }
  dict(value: Value | undefined): Dict { const found = this.get(value); return isDict(found) ? found : {}; }
  /** A list, or a single value as a list of one. References inside are kept. */
  list(value: Value | undefined): Value[] { const found = this.get(value); return Array.isArray(found) ? found : value === undefined || value === null ? [] : [value]; }
  numbers(value: Value | undefined): number[] { return this.list(value).map(item => Number(this.get(item))); }
  filters(dict: Dict): string[] { return this.list(dict["/Filter"]).map(name => String(this.get(name))); }

  async unpack({ dict, bytes }: Stream): Promise<Uint8Array> {
    let data = bytes;
    for (const filter of this.filters(dict)) {
      if (filter !== "/FlateDecode" && filter !== "/Fl") throw new PlanFileError("This PDF is packed in a way that can't be read here. Take a screenshot of the plan and import that instead.");
      data = await inflate(data);
    }
    const settings = this.dict(this.list(dict["/DecodeParms"])[0]);
    if (Number(settings["/Predictor"] ?? 1) < 10) return data;
    const colours = Number(settings["/Colors"] ?? 1), bits = Number(settings["/BitsPerComponent"] ?? 8);
    return unpredict(data, Math.max(1, (colours * bits) >> 3), Math.ceil((colours * bits * Number(settings["/Columns"] ?? 1)) / 8));
  }

  pages(): Dict[] {
    const root = [...this.places.values()].map(value => (isDict(value) ? value : null)).findLast(value => value?.["/Type"] === "/Catalog");
    const found: Dict[] = [];
    const walk = (value: Value | undefined, inherited: Dict, depth: number) => {
      const node = { ...inherited, ...this.dict(value) };
      if (depth > 40) return;
      if (node["/Kids"] && node["/Type"] !== "/Page") for (const kid of this.list(node["/Kids"])) walk(kid, Object.fromEntries(["/MediaBox", "/CropBox", "/Rotate", "/Resources"].flatMap(key => (node[key] === undefined ? [] : [[key, node[key]]]))), depth + 1);
      else found.push(node);
    };
    if (root) walk(root["/Pages"], {}, 0);
    return found.length ? found : [...this.places.values()].filter((value): value is Dict => isDict(value) && value["/Type"] === "/Page");
  }

  async content(page: Dict): Promise<string> {
    const parts = await Promise.all(this.list(page["/Contents"]).map(async item => { const stream = this.raw(item); return Pdf.isStream(stream) ? latin(await this.unpack(stream)) : ""; }));
    return parts.join("\n");
  }
}

/** Turns a packed photo into pixels. Only a browser can do this, so it is handed in. */
export type ReadPhoto = (bytes: Uint8Array) => Promise<{ width: number; height: number; grey: Uint8Array }>;

async function readPicture(pdf: Pdf, stream: Stream, readPhoto: ReadPhoto): Promise<Omit<PlanPicture, "place"> | null> {
  const { dict } = stream;
  if (pdf.filters(dict).at(-1) === "/DCTDecode") return readPhoto(pdf.filters(dict).length > 1 ? await inflate(stream.bytes) : stream.bytes);
  const [width, height, bits] = ["/Width", "/Height", "/BitsPerComponent"].map((key, i) => Number(pdf.get(dict[key]) ?? [0, 0, 1][i]));
  const data = await pdf.unpack(stream);
  const row = data.length / height, colours = Math.max(1, Math.round((row * 8) / (width * bits)));
  if (!width || !height || (bits !== 8 && bits !== 1) || data.length < Math.ceil((width * bits * colours) / 8) * height) return null;
  const inverted = pdf.numbers(dict["/Decode"])[0] === 1;
  const space = pdf.list(dict["/ColorSpace"]).map(item => pdf.raw(item));
  const palette = space[0] === "/Indexed" ? (Pdf.isStream(space[3]) ? await pdf.unpack(space[3]) : space[3] instanceof Written ? Uint8Array.from(space[3].text, c => c.charCodeAt(0)) : null) : null;
  const grey = new Uint8Array(width * height), stride = Math.ceil((width * bits * colours) / 8);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let light: number;
    if (bits === 1) light = (data[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0;
    else {
      const from = palette ?? data, at = palette ? data[y * stride + x] * 3 : y * stride + x * colours;
      light = palette || colours === 3 ? from[at] * 0.3 + from[at + 1] * 0.59 + from[at + 2] * 0.11 : colours === 4 ? 255 - Math.min(255, from[at] * 0.3 + from[at + 1] * 0.59 + from[at + 2] * 0.11 + from[at + 3]) : from[at];
    }
    grey[y * width + x] = inverted ? 255 - light : light;
  }
  return { width, height, grey };
}

interface Pen { matrix: Matrix; stroke: number[]; fill: number[]; width: number; dashed: boolean; /** How solid fills are, from 0 to 1 */ clear: number }
const brightness = ([r, g, b]: number[]) => 0.3 * r + 0.59 * g + 0.11 * b;
const colour = (parts: number[]): number[] => (parts.length >= 4 ? parts.slice(0, 3).map(part => (1 - part) * (1 - parts[3])) : parts.length === 3 ? parts : [parts[0] ?? 0, parts[0] ?? 0, parts[0] ?? 0]);
const hex = (rgb: number[]) => `#${rgb.map(part => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, "0")).join("")}`;

/** Reads one page of a PDF, in points (72 to an inch of paper). */
export async function parsePdf(bytes: Uint8Array, readPhoto: ReadPhoto, pageNumber = 0): Promise<PlanDrawing & { pages: number }> {
  const pdf = await Pdf.open(bytes);
  if (pdf.encrypted) throw new PlanFileError("This PDF is protected. Take a screenshot of the plan and import that instead.");
  const pages = pdf.pages(), page = pages[pageNumber];
  if (!page) throw new PlanFileError("This PDF has no pages that can be read.");
  const drawing: PlanDrawing = { lines: [], areas: [], texts: [], marks: [], metres: null, paperUnit: 72 };
  let pictureSize = 0, order = 0;

  const box = pdf.numbers(page["/CropBox"] ?? page["/MediaBox"]), turn = (((Number(pdf.get(page["/Rotate"])) || 0) % 360) + 360) % 360;
  const [left, bottom, right, top] = box.length === 4 ? box : [0, 0, 595, 842];
  /** A coloured background as big as the page */
  const isSheet = (rings: Point[][]) => { const all = rings.flat(), xs = all.map(p => p.x), ys = all.map(p => p.y); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) > (right - left) * (top - bottom) * 0.8; };

  const run = async (code: string, resources: Dict, start: Pen, depth: number) => {
    const reader = new Reader(code), stack: Pen[] = [], layers: (string | null)[] = [];
    let pen = start, args: Value[] = [], path: { points: Point[]; curves: boolean[]; closed: boolean }[] = [];
    const num = (i: number) => Number(args[i]) || 0;
    const last = () => path.at(-1);
    const to = (p: Point, curve = false) => { const part = last(); if (part) { part.points.push(p); part.curves.push(curve); } };
    const layerName = (kind: "line" | "fill", rgb: number[]) => {
      const named = layers.findLast(Boolean);
      const pale = brightness(rgb) > (kind === "line" ? 0.75 : 0.45) ? "pale " : "";
      if (named) return pale ? `${named} (pale)` : named;
      return kind === "fill" ? `Filled ${pale}${hex(rgb)}` : `Lines ${pen.dashed ? "dashed " : ""}${pale}${(pen.width * enlargement(pen.matrix)).toFixed(1)} pt ${hex(rgb)}`;
    };
    const paint = (stroke: boolean, fill: boolean) => {
      order++;
      // See-through colours only tint a room
      if (fill && pen.clear > 0.6) {
        const rings = path.filter(({ points }) => points.length > 2).map(({ points }) => points.map(p => apply(pen.matrix, p)));
        const pale = brightness(pen.fill) >= 0.93;
        // Small round white shapes are labels lying on the plan, not holes in it
        if (rings.length && !isSheet(rings) && !(pale && rings.every(ring => ring.length > 8))) drawing.areas.push(pale ? { rings, order, layer: "", covers: true } : { rings, order, layer: layerName("fill", pen.fill) });
      }
      if (stroke && brightness(pen.stroke) < 0.93) {
        const layer = layerName("line", pen.stroke), thick = pen.width * enlargement(pen.matrix);
        for (const { points, curves, closed } of path) {
          const all = closed && points.length > 2 ? [...points, points[0]] : points;
          all.slice(1).forEach((b, i) => drawing.lines.push({ a: apply(pen.matrix, all[i]), b: apply(pen.matrix, b), layer, thick, order, ...(curves[i + 1] && { curve: true }) }));
        }
      }
      path = [];
    };

    for (let token = reader.next(); token !== undefined; token = reader.next()) {
      if (!(token instanceof Word)) { args.push(token); continue; }
      switch (token.text) {
        case "q": stack.push(pen); pen = { ...pen }; break;
        case "Q": pen = stack.pop() ?? pen; break;
        case "cm": pen = { ...pen, matrix: chain([num(0), num(1), num(2), num(3), num(4), num(5)], pen.matrix) }; break;
        case "w": pen = { ...pen, width: num(0) }; break;
        case "gs": {
          const state = pdf.dict(pdf.dict(resources["/ExtGState"])[String(args[0])]), wide = pdf.get(state["/LW"]), dash = pdf.list(state["/D"])[0];
          pen = { ...pen, ...(typeof wide === "number" && { width: wide }), ...(dash !== undefined && { dashed: pdf.numbers(dash).some(length => length > 0) }), ...(typeof pdf.get(state["/ca"]) === "number" && { clear: pdf.get(state["/ca"]) as number }) };
          break;
        }
        case "d": pen = { ...pen, dashed: pdf.numbers(args[0]).some(length => length > 0) }; break;
        case "g": case "rg": case "k": case "sc": case "scn": { const parts = args.filter(part => typeof part === "number"); if (parts.length) pen = { ...pen, fill: colour(parts) }; break; }
        case "G": case "RG": case "K": case "SC": case "SCN": { const parts = args.filter(part => typeof part === "number"); if (parts.length) pen = { ...pen, stroke: colour(parts) }; break; }
        case "m": path.push({ points: [{ x: num(0), y: num(1) }], curves: [false], closed: false }); break;
        case "l": to({ x: num(0), y: num(1) }); break;
        case "c": case "v": case "y": {
          const from = last()?.points.at(-1);
          if (!from) break;
          const [p, q, r] = token.text === "c" ? [0, 2, 4].map(i => ({ x: num(i), y: num(i + 1) })) : token.text === "v" ? [from, { x: num(0), y: num(1) }, { x: num(2), y: num(3) }] : [{ x: num(0), y: num(1) }, { x: num(2), y: num(3) }, { x: num(2), y: num(3) }];
          for (let i = 1; i <= 8; i++) { const t = i / 8, s = 1 - t; const mix = (key: "x" | "y") => s * s * s * from[key] + 3 * s * s * t * p[key] + 3 * s * t * t * q[key] + t * t * t * r[key]; to({ x: mix("x"), y: mix("y") }, true); }
          break;
        }
        case "h": { const part = last(); if (part) part.closed = true; break; }
        case "re": { const [x, y, w, h] = [num(0), num(1), num(2), num(3)]; path.push({ points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], curves: [], closed: true }); break; }
        case "S": paint(true, false); break;
        case "s": { const part = last(); if (part) part.closed = true; paint(true, false); break; }
        case "f": case "F": case "f*": paint(false, true); break;
        case "b": case "b*": { const part = last(); if (part) part.closed = true; paint(true, true); break; }
        case "B": case "B*": paint(true, true); break;
        case "n": path = []; break;
        case "BDC": case "BMC": {
          const group = args[0] === "/OC" && typeof args[1] === "string" ? pdf.dict(pdf.dict(resources["/Properties"])[args[1]]) : null;
          const name = group?.["/Name"];
          layers.push(name instanceof Written ? name.text.replace(/^\u00fe\u00ff/, "").replace(/\0/g, "") : null);
          break;
        }
        case "EMC": layers.pop(); break;
        case "BI": { const end = /\sEI(?=\s|$)/g; end.lastIndex = reader.at; reader.at = end.exec(code) ? end.lastIndex : code.length; break; }
        case "Do": {
          const stream = pdf.raw(pdf.dict(resources["/XObject"])[String(args[0])]);
          if (!Pdf.isStream(stream) || depth > 8) break;
          if (stream.dict["/Subtype"] === "/Form") {
            const own = pdf.numbers(stream.dict["/Matrix"]);
            const matrix = own.length === 6 ? chain(own as unknown as Matrix, pen.matrix) : pen.matrix;
            await run(latin(await pdf.unpack(stream)), stream.dict["/Resources"] ? pdf.dict(stream.dict["/Resources"]) : resources, { ...pen, matrix }, depth + 1);
          } else if (stream.dict["/Subtype"] === "/Image") {
            // The biggest picture on the page is the scan
            const size = Math.abs(pen.matrix[0] * pen.matrix[3] - pen.matrix[1] * pen.matrix[2]);
            if (size <= pictureSize) break;
            const picture = await readPicture(pdf, stream, readPhoto).catch(error => { if (error instanceof PlanFileError) return null; throw error; });
            if (!picture) break;
            pictureSize = size;
            // Pictures fill a square of 1 by 1, upside down
            drawing.picture = { ...picture, place: chain([1 / picture.width, 0, 0, -1 / picture.height, 0, 1], pen.matrix) };
          }
          break;
        }
      }
      args = [];
    }
  };

  const upright = chain([1, 0, 0, -1, -left, top], turn === 90 ? [0, 1, -1, 0, top - bottom, 0] : turn === 180 ? [-1, 0, 0, -1, right - left, top - bottom] : turn === 270 ? [0, -1, 1, 0, 0, right - left] : IDENTITY);
  await run(await pdf.content(page), pdf.dict(page["/Resources"]), { matrix: upright, stroke: [0, 0, 0], fill: [0, 0, 0], width: 1, dashed: false, clear: 1 }, 0);
  // A logo beside a real drawing is not a scan
  if (drawing.picture && drawing.lines.length + drawing.areas.length > 60 && pictureSize < (right - left) * (top - bottom) * 0.5) delete drawing.picture;
  if (!drawing.picture && !drawing.lines.length && drawing.areas.every(({ covers }) => covers)) throw new PlanFileError("No plan was found on this page. Take a screenshot of it and import that instead.");
  return { ...drawing, pages: pages.length };
}

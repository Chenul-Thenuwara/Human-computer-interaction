import type { FurnitureItem, RoomData } from "./design-context";
import { area, contains, intersect, type Point } from "./polygon";
import { roomOutline, wallLine, wallSides, type WallLine } from "./shape";
import { buildWalls, type Opening } from "./walls";

/**
 * Checks whether people can live with an arrangement: doors open, there is space to walk, and everything can be reached.
 *
 * The room becomes a grid. An exact distance transform (Felzenszwalb & Huttenlocher, 2012) gives every free spot its distance
 * to the nearest obstacle, and a widest-path search from the doors finds how broad the best way to each spot is.
 */

/** In metres. A body needs about 55 cm, and 75 cm is comfortable. */
export const BODY = 0.55, COMFORT = 0.75;
/** What opens or is used from the front, and the free space that takes */
const FRONT: Record<string, number> = { wardrobe: 0.6, dresser: 0.5, desk: 0.6, appliance: 0.6, sofa: 0.3, armchair: 0.3 };
/** Pieces nobody has to walk up to */
const PASSIVE = new Set(["rug", "plant", "planter", "decor", "vase", "statue", "floor-lamp", "pillow", "window", "wall-panel", "wall-art", "heating", "headboard", "toys", "rock"]);
const SEATS = new Set(["dining-chair", "office-chair", "bar-stool", "stool", "bench", "ottoman", "armchair"]);
const TABLES = new Set(["dining-table", "desk", "coffee-table", "side-table", "console-table", "kitchen"]);

export interface SpaceProblem {
  id: string;
  /** `stop` is something that can't work, `hint` something that could be better */
  level: "stop" | "hint";
  text: string;
  /** Pieces it is about */
  items: string[];
  at: Point;
}

/** Corners of a piece on the plan, clockwise from its back left. `grow` adds space in front of it. */
export function itemShape({ position, width, depth, rotation = 0 }: Pick<FurnitureItem, "position" | "width" | "depth" | "rotation">, front = 0): Point[] {
  const turn = (rotation * Math.PI) / 180, [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const { x, y } = position ?? { x: 0, y: 0 };
  const [w, back, ahead] = [width / 2, -depth / 2, depth / 2 + front];
  return [[-w, back], [w, back], [w, ahead], [-w, ahead]].map(([a, b]) => ({ x: x + a * cos - b * sin, y: y + a * sin + b * cos }));
}
/** The strip in front of a piece */
function frontZone(item: FurnitureItem, size: number): Point[] {
  const [, , c, d] = itemShape(item), [, , far, farther] = itemShape(item, size);
  return [d, c, far, farther];
}
const shared = (a: Point[], b: Point[]) => { const both = intersect(a, b); return both ? area(both) : 0; };

/** Whether a piece stands in the way of someone walking. */
export function isObstacle(item: FurnitureItem): boolean {
  if (!item.position || item.type === "rug" || item.type === "window" || item.mount === "ceiling" || item.mount === "top") return false;
  const base = item.elevation ?? 0;
  if (base > 1.2 || base + item.height < 0.12) return false;
  return item.mount !== "wall" || item.depth > 0.25;
}

/** Squared distance to the nearest cell that is 0, along one line. The lower envelope of parabolas. */
function transformLine(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = 0;
    for (;;) {
      s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      if (s > z[k] || k === 0) break;
      k--;
    }
    if (s <= z[k]) { v[k] = q; z[k + 1] = Infinity; continue; }
    v[++k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  for (let q = 0, i = 0; q < n; q++) {
    while (z[i + 1] < q) i++;
    out[q] = (q - v[i]) ** 2 + f[v[i]];
  }
}

/** Distance from every cell to the nearest blocked one, in cells. */
export function distances(blocked: Uint8Array, columns: number, rows: number): Float64Array {
  const FAR = 1e12, longest = Math.max(columns, rows);
  const grid = Float64Array.from(blocked, cell => (cell ? 0 : FAR));
  const [line, out, z] = [new Float64Array(longest), new Float64Array(longest), new Float64Array(longest + 1)], v = new Int32Array(longest);
  for (let x = 0; x < columns; x++) {
    for (let y = 0; y < rows; y++) line[y] = grid[y * columns + x];
    transformLine(line, rows, out, v, z);
    for (let y = 0; y < rows; y++) grid[y * columns + x] = out[y];
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) line[x] = grid[y * columns + x];
    transformLine(line, columns, out, v, z);
    for (let x = 0; x < columns; x++) grid[y * columns + x] = Math.sqrt(out[x]);
  }
  return grid;
}

/** How broad the best way from the start to every cell is, and where that way is narrowest. Dijkstra, with the narrowest point as the length of a path. */
function widestPaths(clear: Float64Array, columns: number, start: number[]): { width: Float64Array; narrowest: Int32Array } {
  const width = new Float64Array(clear.length), narrowest = new Int32Array(clear.length).fill(-1);
  // Whole classes of width instead of a heap: a few hundred are exact enough, and much faster
  const STEP = 0.25, top = Math.ceil(Math.max(1, ...start.map(cell => clear[cell])) / STEP) + 1;
  const buckets: number[][] = Array.from({ length: top + 1 }, () => []);
  const put = (cell: number) => buckets[Math.min(top, Math.floor(width[cell] / STEP))].push(cell);
  for (const cell of start) { width[cell] = clear[cell]; narrowest[cell] = cell; put(cell); }
  const around = [1, -1, columns, -columns, columns + 1, columns - 1, -columns + 1, -columns - 1];
  for (let level = top; level >= 0; level--) {
    const bucket = buckets[level];
    while (bucket.length) {
      const cell = bucket.pop()!;
      if (Math.min(top, Math.floor(width[cell] / STEP)) !== level) continue;
      for (const step of around) {
        const next = cell + step;
        if (next < 0 || next >= clear.length || !clear[next]) continue;
        const reach = Math.min(width[cell], clear[next]);
        if (reach <= width[next] + 1e-9) continue;
        width[next] = reach;
        narrowest[next] = clear[next] < width[cell] ? next : narrowest[cell];
        put(next);
      }
    }
  }
  return { width, narrowest };
}

export interface Passage { line: WallLine; opening: Opening; name: string }
/** Doors and openings of a room, also those that belong to the room next door. */
export function passagesOf(data: RoomData, rooms: RoomData[]): Passage[] {
  const walls = buildWalls(data, rooms);
  const found = wallSides(data.room).flatMap(side => walls[side].openings.filter(({ bottom, start, end }) => bottom < 0.05 && end - start > 0.4).map(opening => ({ line: wallLine(data.room, side), opening, name: "" })));
  return found.map((passage, i) => ({ ...passage, name: found.length > 1 ? `door ${i + 1}` : "door" }));
}
const along = ({ x, y, dir, normal }: WallLine, a: number, b: number): Point => ({ x: x + dir.x * a + normal.x * b, y: y + dir.y * a + normal.y * b });

/** The floor a door sweeps over, for doors that open into this room. */
export function doorSwing({ line, opening: { start, end, feature } }: Passage): Point[] | null {
  if (feature?.type !== "door" || feature.style === "sliding" || feature.style === "garage") return null;
  const size = end - start;
  return [along(line, start, 0), ...Array.from({ length: 7 }, (_, i) => { const turn = (i * Math.PI) / 12; return along(line, start + Math.cos(turn) * size, Math.sin(turn) * size); })];
}

const cm = (metres: number) => Math.round(metres * 100);
export type LengthText = (metres: number) => string;

/** Everything that would be in the way in this room, most serious first. */
export function checkRoom(data: RoomData, rooms: RoomData[] = [data], say: LengthText = metres => `${cm(metres)} cm`): SpaceProblem[] {
  const { room, furniture } = data;
  const problems: SpaceProblem[] = [];
  const obstacles = furniture.filter(isObstacle).map(item => ({ item, shape: itemShape(item) }));
  if (!obstacles.length) return [];
  const passages = passagesOf(data, rooms);
  const outline = roomOutline(room);

  // Doors that hit something
  for (const passage of passages) {
    const swing = doorSwing(passage);
    const hit = swing && obstacles.filter(({ shape }) => shared(swing, shape) > 0.015);
    if (hit?.length) problems.push({ id: `door-${passage.name}`, level: "stop", text: `The ${passage.name} can't open fully. ${hit[0].item.name} is in its way.`, items: hit.map(({ item }) => item.id), at: along(passage.line, (passage.opening.start + passage.opening.end) / 2, 0.4) });
  }

  // Pieces standing in each other
  obstacles.forEach((a, i) => obstacles.slice(i + 1).forEach(b => {
    const [one, two] = [a.item, b.item];
    // Arc lamps reach over what stands beside them
    if (one.type === "floor-lamp" || two.type === "floor-lamp") return;
    if ((SEATS.has(one.type) && TABLES.has(two.type)) || (SEATS.has(two.type) && TABLES.has(one.type))) return;
    // Kitchen units, bathroom fittings and parts of one thing are meant to touch
    if (one.type === two.type && ["kitchen", "bathroom", "appliance"].includes(one.type)) return;
    if ((one.elevation ?? 0) >= (two.elevation ?? 0) + two.height - 0.02 || (two.elevation ?? 0) >= (one.elevation ?? 0) + one.height - 0.02) return;
    const both = shared(a.shape, b.shape);
    if (both > 0.03 && both > 0.12 * Math.min(area(a.shape), area(b.shape))) problems.push({ id: `overlap-${one.id}-${two.id}`, level: "stop", text: `${one.name} and ${two.name} stand in each other.`, items: [one.id, two.id], at: one.position! });
  }));

  // The grid, with a margin for the doorways
  const cell = room.width * room.length > 60 ? 0.1 : 0.05, margin = 0.6;
  const columns = Math.ceil((room.width + margin * 2) / cell), rows = Math.ceil((room.length + margin * 2) / cell);
  const at = (index: number): Point => ({ x: ((index % columns) + 0.5) * cell - margin, y: (Math.floor(index / columns) + 0.5) * cell - margin });
  const indexOf = ({ x, y }: Point) => Math.floor((y + margin) / cell) * columns + Math.floor((x + margin) / cell);
  const doorways = passages.map(({ line, opening: { start, end } }) => [along(line, start, 0.03), along(line, end, 0.03), along(line, end, -margin), along(line, start, -margin)]);
  const blocked = new Uint8Array(columns * rows);
  for (let i = 0; i < blocked.length; i++) {
    const point = at(i);
    const onEdge = i % columns === 0 || i % columns === columns - 1 || i < columns || i >= columns * (rows - 1);
    if (onEdge || (!contains(outline, point) && !doorways.some(way => contains(way, point)))) blocked[i] = 1;
  }
  for (const { shape } of obstacles) {
    const xs = shape.map(p => p.x), ys = shape.map(p => p.y);
    for (let y = Math.min(...ys); y <= Math.max(...ys) + cell; y += cell) for (let x = Math.min(...xs); x <= Math.max(...xs) + cell; x += cell) {
      const index = indexOf({ x, y });
      if (index >= 0 && index < blocked.length && contains(shape, at(index))) blocked[index] = 1;
    }
  }
  const clear = distances(blocked, columns, rows);
  // From the middle of a cell to the edge of the obstacle
  for (let i = 0; i < clear.length; i++) clear[i] = Math.max(0, clear[i] - 0.5);
  const metres = (cells: number) => cells * cell * 2;

  if (passages.length) {
    // Starts just inside the doorway, so the depth of the wall doesn't count as a narrow spot
    const starts = passages.map(({ line, opening: { start, end } }) => [-0.25, -0.15, -0.05].map(depth => indexOf(along(line, (start + end) / 2, depth))).filter(index => clear[index] > 0));
    const first = widestPaths(clear, columns, starts[0]);
    passages.slice(1).forEach((passage, i) => {
      const best = starts[i + 1].reduce((most, index) => (first.width[index] > first.width[most] ? index : most), starts[i + 1][0]);
      const width = best === undefined ? 0 : metres(first.width[best]);
      // A narrow door can't have a broad path
      const limit = Math.min(...[passages[0], passage].map(({ opening }) => opening.end - opening.start)) - 0.1;
      if (width >= Math.min(COMFORT, limit)) return;
      const spot = width > 0 ? at(first.narrowest[best]) : along(passage.line, (passage.opening.start + passage.opening.end) / 2, 0.3);
      const near = obstacles.filter(({ shape }) => shape.some((a, n) => { const b = shape[(n + 1) % 4]; const t = Math.max(0, Math.min(1, ((spot.x - a.x) * (b.x - a.x) + (spot.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1))); return Math.hypot(spot.x - a.x - t * (b.x - a.x), spot.y - a.y - t * (b.y - a.y)) < width / 2 + 0.12; }));
      const between = `between door 1 and ${passage.name}`;
      problems.push({
        id: `path-${passage.name}`, level: width < BODY ? "stop" : "hint", items: near.map(({ item }) => item.id), at: spot,
        text: width < 0.15 ? `There is no way through ${between}.` : `The way ${between} is only ${say(width)} wide. ${width < BODY ? "Nobody fits through comfortably." : `${say(COMFORT)} is better.`}`,
      });
    });

    // Pieces nobody can get to
    const { width: reach } = widestPaths(clear, columns, starts.flat());
    const cutOff: FurnitureItem[] = [];
    for (const { item, shape } of obstacles) {
      if (PASSIVE.has(item.type) || (SEATS.has(item.type) && obstacles.some(other => TABLES.has(other.item.type) && shared(itemShape(other.item, 0.3), shape) > 0))) continue;
      const xs = shape.map(p => p.x), ys = shape.map(p => p.y), near = 0.45;
      let best = 0;
      for (let y = Math.min(...ys) - near; y <= Math.max(...ys) + near; y += cell) for (let x = Math.min(...xs) - near; x <= Math.max(...xs) + near; x += cell) {
        const index = indexOf({ x, y });
        if (index >= 0 && index < reach.length && reach[index] > best) best = reach[index];
      }
      if (metres(best) < BODY - 0.1) cutOff.push(item);
    }
    // One cause, one message
    if (cutOff.length > 2) problems.push({ id: "reach", level: "stop", text: `${cutOff[0].name} and ${cutOff.length - 1} other pieces can't be reached from the door.`, items: cutOff.map(({ id }) => id), at: cutOff[0].position! });
    else cutOff.forEach(item => problems.push({ id: `reach-${item.id}`, level: "stop", text: `${item.name} is hard to get to.`, items: [item.id], at: item.position! }));
  } else problems.push({ id: "no-door", level: "hint", text: "This room has no door yet.", items: [], at: { x: room.width / 2, y: 0 } });

  // Space to use things
  for (const { item } of obstacles) {
    const size = FRONT[item.type];
    if (!size || item.mount === "wall") continue;
    const zone = frontZone(item, size);
    const inside = intersect(zone, outline), free = inside ? area(inside) : 0;
    const taken = obstacles.filter(other => other.item !== item && !SEATS.has(other.item.type) && !(SEATS.has(item.type) && TABLES.has(other.item.type)) && shared(zone, other.shape) > 0.2 * area(zone));
    if (taken.length || free < 0.8 * area(zone)) problems.push({ id: `front-${item.id}`, level: "hint", text: `${item.name} needs ${say(size)} of free space in front${taken.length ? `, where ${taken[0].item.name} stands` : ""}.`, items: [item.id, ...taken.map(other => other.item.id)], at: item.position! });
  }

  // Windows behind tall pieces
  for (const feature of room.features ?? []) {
    if (feature.type !== "window" || !wallSides(room).includes(feature.wall)) continue;
    const line = wallLine(room, feature.wall), zone = [along(line, feature.position - feature.width / 2, 0), along(line, feature.position + feature.width / 2, 0), along(line, feature.position + feature.width / 2, 0.3), along(line, feature.position - feature.width / 2, 0.3)];
    const cover = obstacles.find(({ item, shape }) => (item.elevation ?? 0) + item.height > feature.elevation + feature.height * 0.4 && item.type !== "plant" && item.type !== "floor-lamp" && shared(zone, shape) > 0.4 * area(zone));
    if (cover) problems.push({ id: `window-${feature.id}`, level: "hint", text: `${cover.item.name} covers a window.`, items: [cover.item.id], at: along(line, feature.position, 0.2) });
  }

  return problems.sort((a, b) => Number(b.level === "stop") - Number(a.level === "stop"));
}

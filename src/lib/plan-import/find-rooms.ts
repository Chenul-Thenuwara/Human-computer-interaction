import { area as areaOf, bounds, contains, type Point } from "../polygon";
import { isDoorName, isWindowName, type PlanDrawing } from "./drawing";
import { boxes, depth, dropThin, fillThin, outlineOf, parts, type Mask, type Size } from "./grid";
import { cornersOf, sidesOf, simplify, snapToLines, withoutNicks, type Guide } from "./outline";

/** How walls are drawn: filled in, as two lines, or as one line. */
export type WallStyle = "filled" | "double" | "single";
export interface FoundRoom {
  /** The inside faces of the walls, clockwise. The first wall runs from the first corner to the second */
  corners: Point[];
  /** Thickness of each wall, or null where the drawing doesn't show it */
  thick: (number | null)[];
  name?: string;
}
export interface FoundOpening { kind: "door" | "window" | "opening"; from: Point; to: Point }
export interface FoundPlan { rooms: FoundRoom[]; openings: FoundOpening[]; style: WallStyle }

/** All sizes in metres. */
const DOOR = 1.6, ARCH = 3, GATE = 5.2, NARROWEST = 0.5, THICKEST = 0.55;
/** Spaces that stay this close to their edges everywhere are the inside of a wall */
const HOLLOW = 0.24;
const SMALLEST_ROOM = 1.2;
const MARGIN = 0.6;

interface Plan extends Size { cell: number; left: number; top: number; /** Anything drawn */ ink: Mask; /** Lines and shapes on the wall layers */ walls: Mask; /** Only what is filled in */ filled: Mask }

/** Cuts the drawing, already in metres, into squares. */
function toSquares(drawing: PlanDrawing, layers: Set<string>): Plan {
  const wanted = drawing.lines.filter(({ layer }) => layers.has(layer));
  const shapes = drawing.areas.filter(({ layer }) => layers.has(layer));
  const { picture } = drawing;
  const points = [...wanted.flatMap(({ a, b }) => [a, b]), ...shapes.flatMap(({ rings }) => rings.flat())];
  let box = points.length ? points.reduce((edge, p) => ({ left: Math.min(edge.left, p.x), right: Math.max(edge.right, p.x), top: Math.min(edge.top, p.y), bottom: Math.max(edge.bottom, p.y) }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }) : null;
  let cell = 0.02;
  if (picture) {
    const [a, b, , , e, f] = picture.place, pixel = Math.hypot(a, b);
    box = { left: e, top: f, right: e + picture.width * pixel, bottom: f + picture.height * pixel };
    cell = Math.max(1, Math.round(cell / pixel)) * pixel;
  }
  if (!box) box = { left: 0, top: 0, right: 1, bottom: 1 };
  const count = (size: number) => ((box.right - box.left + MARGIN * 2) / size) * ((box.bottom - box.top + MARGIN * 2) / size);
  while (count(cell) > 4_000_000) cell *= picture ? 2 : 1.25;
  const [left, top] = [box.left - MARGIN, box.top - MARGIN];
  const cols = Math.ceil((box.right - left + MARGIN) / cell), rows = Math.ceil((box.bottom - top + MARGIN) / cell);
  const make = () => new Uint8Array(cols * rows);
  const plan: Plan = { cols, rows, cell, left, top, ink: make(), walls: make(), filled: make() };

  if (picture) {
    fromPicture(plan, picture);
    return plan;
  }
  const stroke = (mask: Mask, a: Point, b: Point) => {
    const [x0, y0, x1, y1] = [(a.x - left) / cell, (a.y - top) / cell, (b.x - left) / cell, (b.y - top) / cell];
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5) || 1;
    for (let i = 0; i <= steps; i++) {
      const x = Math.floor(x0 + ((x1 - x0) * i) / steps), y = Math.floor(y0 + ((y1 - y0) * i) / steps);
      if (x >= 0 && y >= 0 && x < cols && y < rows) mask[y * cols + x] = 1;
    }
  };
  const fill = (masks: Mask[], rings: Point[][], value = 1) => {
    const edges = rings.flatMap(ring => ring.map((a, i) => [a, ring[(i + 1) % ring.length]] as const));
    const ys = edges.map(([a]) => a.y);
    for (let row = Math.max(0, Math.floor((Math.min(...ys) - top) / cell)); row <= Math.min(rows - 1, Math.floor((Math.max(...ys) - top) / cell)); row++) {
      const y = top + (row + 0.5) * cell;
      const hits = edges.filter(([a, b]) => a.y > y !== b.y > y).map(([a, b]) => a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)).sort((p, q) => p - q);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        const from = Math.max(0, Math.round((hits[i] - left) / cell)), to = Math.min(cols, Math.round((hits[i + 1] - left) / cell));
        if (to > from) for (const mask of masks) mask.fill(value, row * cols + from, row * cols + to);
      }
    }
  };
  const everything = [plan.ink, plan.walls, plan.filled];
  // In the order they were drawn, as white paint hides what is under it
  const steps = [
    ...drawing.lines.map(({ a, b, layer, curve, thick = 0, order = 0 }) => ({ order, draw: () => {
      const wall = layers.has(layer), length = Math.hypot(b.x - a.x, b.y - a.y);
      stroke(plan.ink, a, b);
      if (wall && !curve) stroke(plan.walls, a, b);
      if (!wall || thick < 0.05 || !length) return;
      // A wall drawn with one very thick pen
      const [nx, ny] = [(-(b.y - a.y) / length) * thick / 2, ((b.x - a.x) / length) * thick / 2];
      fill(everything, [[{ x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }, { x: b.x - nx, y: b.y - ny }, { x: a.x - nx, y: a.y - ny }]]);
    } })),
    ...drawing.areas.map(({ rings, layer, covers, order = 0 }) => ({ order, draw: () => fill(covers || layers.has(layer) ? everything : [plan.ink], rings, covers ? 0 : 1) })),
  ];
  steps.sort((one, two) => one.order - two.order).forEach(({ draw }) => draw());
  return plan;
}

/** Ink is what is clearly darker than the paper around it, so shadows on a photo don't count. */
function fromPicture(plan: Plan, { width, height, grey, place }: NonNullable<PlanDrawing["picture"]>) {
  const { cols, rows, cell, left, top, ink, walls, filled } = plan;
  const pixel = Math.hypot(place[0], place[1]), step = Math.round(cell / pixel);
  const [offsetX, offsetY] = [Math.round((place[4] - left) / cell), Math.round((place[5] - top) / cell)];
  // Bright lines on a dark sheet, like a blueprint, are turned around
  let light = 0; for (const value of grey) light += value;
  const flip = light / grey.length < 110;
  const w = Math.floor(width / step), h = Math.floor(height / step);
  const mean = new Float32Array(w * h), dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0, least = 255;
    for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) { const raw = grey[(y * step + dy) * width + x * step + dx], value = flip ? 255 - raw : raw; sum += value; if (value < least) least = value; }
    mean[y * w + x] = sum / (step * step); dark[y * w + x] = least;
  }
  // The paper's own brightness: the bright end of each neighbourhood of 1.5 m
  const patch = Math.max(8, Math.round(1.5 / cell)), across = Math.ceil(w / patch), down = Math.ceil(h / patch);
  const paper = new Float32Array(across * down);
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const counts = new Uint32Array(256); let total = 0;
    for (let y = j * patch; y < Math.min(h, (j + 1) * patch); y++) for (let x = i * patch; x < Math.min(w, (i + 1) * patch); x++) { counts[mean[y * w + x] | 0]++; total++; }
    let level = 255; for (let seen = 0; level > 0 && seen + counts[level] < total * 0.2; level--) seen += counts[level];
    paper[j * across + i] = level;
  }
  // A patch filled with wall borrows from its brighter neighbours
  const smooth = paper.map((_, at) => { const i = at % across, j = (at - i) / across; let best = 0; for (let y = Math.max(0, j - 1); y <= Math.min(down - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(across - 1, i + 1); x++) best = Math.max(best, paper[y * across + x]); return Math.max(paper[at], best * 0.8); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sheet = smooth[Math.floor(y / patch) * across + Math.floor(x / patch)], at = (y + offsetY) * cols + x + offsetX;
    if (y + offsetY >= rows || x + offsetX >= cols) continue;
    if (dark[y * w + x] < sheet * 0.72) ink[at] = walls[at] = 1;
    if (mean[y * w + x] < sheet * 0.55) filled[at] = 1;
  }
}

/** Removes loose things that can't be walls: letters, tables, chairs, beds. */
function withoutFurniture(mask: Mask, size: Plan): Mask {
  const { label, count } = parts(mask, size, true), all = boxes(label, count, size), out = mask.slice();
  const metres = (cells: number) => cells * size.cell;
  const loose = all.map((box, part) => {
    const [w, h] = [metres(box.x1 - box.x0 + 1), metres(box.y1 - box.y0 + 1)];
    if (!part || Math.max(w, h) > 2.6) return false;
    if (Math.max(w, h) < 0.4) return true;
    if (Math.min(w, h) < 0.36) return false;
    // A piece of wall leaves most of the rectangle around it open; furniture closes it off
    const cols = box.x1 - box.x0 + 3, rows = box.y1 - box.y0 + 3, open = new Uint8Array(cols * rows).fill(1);
    for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) if (label[y * size.cols + x] === part) open[(y - box.y0 + 1) * cols + x - box.x0 + 1] = 0;
    const outside = parts(open, { cols, rows }).label;
    let free = 0; for (const other of outside) if (other === outside[0]) free++;
    return 1 - (free - 2 * (cols + rows) + 4) / ((cols - 2) * (rows - 2)) > 0.5;
  });
  label.forEach((part, at) => { if (part && loose[part]) out[at] = 0; });
  return out;
}

interface Gap { x0: number; y0: number; x1: number; y1: number; level: boolean; /** The wall runs on past both ends, rather than ending at a wall across */ between: boolean }

/** Walls with the space between their two lines filled in. */
function withHollows(walls: Mask, plan: Plan): Mask {
  const free = walls.map(wall => 1 - wall), { label, count } = parts(free, plan), far = depth(free, plan), reach = new Float32Array(count + 1);
  label.forEach((part, at) => { if (far[at] > reach[part]) reach[part] = far[at]; });
  return walls.map((wall, at) => (wall || reach[label[at]] * plan.cell < HOLLOW ? 1 : 0));
}

/** Openings: places where a wall stops and goes on in the same line a little further. */
function findGaps(walls: Mask, plan: Plan, style: WallStyle): Gap[] {
  const thinnest = style === "single" ? 0 : 0.05;
  const body = style === "single" ? walls : withHollows(walls, plan), behind = style === "single" ? 0 : Math.round(0.06 / plan.cell);
  const { cols, rows, cell } = plan, found: Gap[] = [];
  const [least, most, thickest] = [NARROWEST / cell, GATE / cell, THICKEST / cell];
  for (const level of [true, false]) {
    const [length, count] = level ? [cols, rows] : [rows, cols];
    const index = (line: number, i: number) => (level ? line * cols + i : i * cols + line);
    const at = (line: number, i: number) => walls[index(line, i)];
    // An open door is a thin line with room behind it. A wall goes on
    const isEnd = (line: number, i: number) => i >= 0 && i < length && body[index(line, i)] === 1;
    let open: { from: number; to: number; first: number; last: number }[] = [];
    const finish = (gap: (typeof open)[number]) => {
      const thick = gap.last - gap.first + 1;
      if (thick * cell < thinnest || thick > thickest) return;
      // A strip of floor beside a wall is no opening. In an opening the wall goes on in the same line, or sticks out from the walls beside it
      const middle = (gap.first + gap.last) >> 1, further = Math.round(0.28 / cell), beyond = Math.max(2, Math.round(0.04 / cell));
      const goesOn = [isEnd(middle, gap.from - further), isEnd(middle, gap.to + further)];
      const sticksOut = [gap.from - 1 - behind, gap.to + 1 + behind].every(i => [gap.first - beyond, gap.last + beyond].every(line => line < 0 || line >= count || !isEnd(line, i)));
      if (!goesOn[0] && !goesOn[1] && !sticksOut) return;
      const between = goesOn[0] && goesOn[1];
      found.push({ ...(level ? { x0: gap.from, x1: gap.to, y0: gap.first, y1: gap.last } : { x0: gap.first, x1: gap.last, y0: gap.from, y1: gap.to }), level, between });
    };
    for (let line = 0; line < count; line++) {
      const next: typeof open = [];
      let start = -1;
      for (let i = 0; i <= length; i++) {
        if (i < length && !at(line, i)) { if (start < 0) start = i; continue; }
        // Both ends must be wall, not the edge of the sheet
        if (start > 0 && i < length && i - start >= least && i - start <= most && isEnd(line, start - 1 - behind) && isEnd(line, i + behind)) {
          const same = open.findIndex(gap => Math.abs(gap.from - start) <= 2 && Math.abs(gap.to - i + 1) <= 2);
          const gap = same >= 0 ? open.splice(same, 1)[0] : { from: start, to: i - 1, first: line, last: line };
          next.push({ ...gap, last: line });
        }
        start = -1;
      }
      open.forEach(finish);
      open = next;
    }
    open.forEach(finish);
  }
  return found;
}

interface Attempt { rooms: { id: number; mask: Mask; space: number }[]; label: Int32Array; outside: number; gaps: Gap[]; style: WallStyle; space: number }

function attempt(plan: Plan, style: WallStyle): Attempt {
  const { cols, rows, cell } = plan;
  const squares = (metres: number) => Math.max(1, Math.round(metres / cell));
  const walls = withoutFurniture(style === "filled" ? dropThin(plan.filled, plan, Math.max(1, Math.floor(0.025 / cell))) : plan.walls, plan);
  let gaps = findGaps(walls, plan, style);

  // Close the openings, see which spaces that leaves, and open those again that turn out not to part two spaces
  const spacesWith = (list: Gap[]) => {
    const free = walls.map(wall => 1 - wall);
    for (const { x0, y0, x1, y1 } of list) for (let y = y0; y <= y1; y++) free.fill(0, y * cols + x0, y * cols + x1 + 1);
    return { free, ...parts(free, plan) };
  };
  let spaces = spacesWith(gaps);
  const sides = ({ x0, y0, x1, y1, level }: Gap): [number, number] => {
    const look = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : spaces.label[y * cols + x]);
    const [mx, my] = [(x0 + x1) >> 1, (y0 + y1) >> 1];
    return level ? [look(mx, y0 - 1), look(mx, y1 + 1)] : [look(x0 - 1, my), look(x1 + 1, my)];
  };
  for (let round = 0; round < 3; round++) {
    const outside = spaces.label[0], before = gaps.length;
    gaps = gaps.filter(gap => {
      const [one, two] = sides(gap);
      if (!one || !two || one === two) return false;
      const wide = (gap.level ? gap.x1 - gap.x0 + 1 : gap.y1 - gap.y0 + 1) * cell;
      return wide <= (gap.between ? ARCH : DOOR) || one === outside || two === outside;
    });
    if (gaps.length === before) break;
    spaces = spacesWith(gaps);
  }

  const { free, label, count } = spaces;
  const outside = label[0], all = boxes(label, count, plan), far = depth(free, plan);
  const reach = new Float32Array(count + 1);
  label.forEach((part, at) => { if (far[at] > reach[part]) reach[part] = far[at]; });
  const space = all.map(box => box.size * cell * cell);
  // The inside of a wall drawn as two lines
  const hollow = all.map((_, part) => reach[part] * cell < HOLLOW);

  // Which spaces are parted by a thin line only, and for how long
  const thin = squares(0.045), beside = new Map<number, Map<number, number>>(), around = new Float64Array(count + 1);
  const meet = (one: number, two: number, near: boolean) => {
    around[one]++; around[two]++;
    if (!near || one === two) return;
    for (const [a, b] of [[one, two], [two, one]]) { const own = beside.get(a) ?? new Map<number, number>(); own.set(b, (own.get(b) ?? 0) + 1); beside.set(a, own); }
  };
  for (const level of [true, false]) {
    const [length, lines] = level ? [cols, rows] : [rows, cols];
    for (let line = 0; line < lines; line++) {
      let last = 0, wall = 0;
      for (let i = 0; i < length; i++) {
        const part = label[level ? line * cols + i : i * cols + line];
        if (!part) { wall++; continue; }
        if (wall && last) meet(last, part, wall <= thin);
        last = part; wall = 0;
      }
    }
  }
  const into = Int32Array.from({ length: count + 1 }, (_, i) => i);
  const home = (part: number): number => (into[part] === part ? part : (into[part] = home(into[part])));
  if (style !== "single") {
    // Smallest first: worktops join the kitchen, and a terrace joins the garden
    const order = all.map((_, part) => part).filter(part => part && part !== outside && !hollow[part]).sort((a, b) => space[a] - space[b]);
    for (const part of order) {
      const others = [...(beside.get(part) ?? [])].filter(([other]) => !hollow[other] && home(other) !== home(part)).sort((a, b) => b[1] - a[1]);
      const total = others.reduce((sum, [, length]) => sum + length, 0);
      if (others.length && total / around[part] > (space[part] < 1.5 ? 0.12 : 0.3)) into[home(part)] = home(others[0][0]);
    }
  }
  // A frame around the whole drawing makes the paper look like a room
  const isRoom = (part: number) => part > 0 && home(part) === part && part !== home(outside) && !hollow[part];
  const candidates = all.map((_, part) => part).filter(isRoom);
  const frames = candidates.filter(part => {
    const box = all[part], others = candidates.filter(other => other !== part);
    const within = others.filter(other => all[other].x0 > box.x0 && all[other].x1 < box.x1 && all[other].y0 > box.y0 && all[other].y1 < box.y1);
    return within.length > 1 && within.length >= others.length * 0.7;
  });
  for (const frame of frames) into[frame] = home(outside);

  const joined = label.map(home);
  const rooms = candidates.filter(part => !frames.includes(part)).flatMap(part => {
    let mask: Mask = new Uint8Array(joined.length);
    joined.forEach((other, at) => { if (other === part) mask[at] = 1; });
    // Lines that stick out into the room are filled in, thin leaks into walls are cut off
    mask = dropThin(fillThin(mask, plan, squares(0.045)), plan, Math.min(squares(0.12), Math.floor(reach[part] * 0.6)));
    let size = 0; for (const full of mask) size += full;
    const covers = size * cell * cell;
    return covers >= SMALLEST_ROOM && reach[part] * cell >= 0.35 ? [{ id: part, mask, space: covers }] : [];
  });
  return { rooms, label: joined, outside: home(outside), gaps, style, space: rooms.reduce((sum, room) => sum + room.space, 0) };
}

/** The angle most lines run at, so plans drawn at a slant can be turned upright. */
export function slant(lines: { a: Point; b: Point }[]): number {
  const bins = new Float64Array(360);
  for (const { a, b } of lines) { const angle = ((Math.atan2(b.y - a.y, b.x - a.x) / Math.PI) * 180 + 360) % 90; bins[Math.round(angle * 4) % 360] += Math.hypot(b.x - a.x, b.y - a.y); }
  const best = bins.indexOf(Math.max(...bins)) / 4;
  const turn = best > 45 ? best - 90 : best;
  if (Math.abs(turn) < 0.2) return 0;
  // Fine-tune with the lines near that angle
  let sum = 0, weight = 0;
  for (const { a, b } of lines) {
    const length = Math.hypot(b.x - a.x, b.y - a.y); let off = ((Math.atan2(b.y - a.y, b.x - a.x) / Math.PI) * 180 - turn + 720) % 90; if (off > 45) off -= 90;
    if (Math.abs(off) < 0.5) { sum += off * length; weight += length; }
  }
  return turn + (weight ? sum / weight : 0);
}

const NAME = /\p{L}{3,}/u;
const SIZE = /\d+([.,]\d+)?\s*(m|cm|mm|m²|m2|sq|ft|')?\s*([x×*]\s*\d|$)/i;

/** Finds the rooms, doors and windows in a drawing measured in metres. */
export function findRooms(drawing: PlanDrawing, layers: string[], wanted: WallStyle | "auto" = "auto"): FoundPlan {
  const chosen = new Set(layers), plan = toSquares(drawing, chosen);
  const { cols, cell, left, top } = plan;
  const place = ({ x, y }: Point): Point => ({ x: left + x * cell, y: top + y * cell });
  const styles: WallStyle[] = wanted === "auto" ? ["filled", "double"] : [wanted];
  const tries = styles.map(style => attempt(plan, style));
  // Filled walls are the surest sign, as long as they enclose about as much
  let best = tries.reduce((most, one) => (one.space > most.space * 1.35 ? one : most));
  if (wanted === "auto" && best.rooms.length < 2) { const single = attempt(plan, "single"); if (single.rooms.length > best.rooms.length) best = single; }

  const guides: Guide[] = [
    ...drawing.lines.filter(({ layer, curve }) => chosen.has(layer) && !curve),
    ...drawing.areas.filter(({ layer }) => chosen.has(layer)).flatMap(({ rings }) => rings.flatMap(ring => ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length] })))),
    // The faces of walls drawn with a thick pen
    ...drawing.lines.filter(({ layer, thick = 0 }) => chosen.has(layer) && thick >= 0.05).flatMap(({ a, b, thick }) => {
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1, [nx, ny] = [(-(b.y - a.y) / length) * thick! / 2, ((b.x - a.x) / length) * thick! / 2];
      return [1, -1].map(way => ({ a: { x: a.x + nx * way, y: a.y + ny * way }, b: { x: b.x + nx * way, y: b.y + ny * way } }));
    }),
  ];

  const rooms = best.rooms.flatMap(({ mask }): FoundRoom[] => {
    const path = outlineOf(mask, plan).map(place);
    if (path.length < 4) return [];
    for (let tolerance = 0.07; tolerance < 1; tolerance *= 1.5) {
      const rough = simplify(path, tolerance);
      const sides = sidesOf(path, rough);
      let corners = withoutNicks(cornersOf(sides, rough), Math.max(0.12, tolerance));
      if (corners.length > 24) continue;
      if (guides.length) corners = withoutNicks(snapToLines(corners, guides, Math.max(0.06, cell * 2.5)), 0.1);
      if (corners.length < 3 || areaOf(corners) < SMALLEST_ROOM * 0.8) return [];
      const name = drawing.texts.filter(({ at, text }) => NAME.test(text) && !SIZE.test(text) && text.length <= 40 && contains(corners, at)).map(({ text }) => text)[0];
      return [{ corners, thick: best.style === "single" ? corners.map(() => null) : thicknesses(corners, best, plan, guides), ...(name && { name }) }];
    }
    return [];
  });

  const openings: FoundOpening[] = best.gaps.flatMap((gap): FoundOpening[] => {
    const { x0, y0, x1, y1, level } = gap, [mx, my] = [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2];
    const side = (x: number, y: number) => best.label[Math.round(y) * cols + Math.round(x)];
    const [one, two] = level ? [side(mx, y0 - 1), side(mx, y1 + 1)] : [side(x0 - 1, my), side(x1 + 1, my)];
    const ids = best.rooms.map(({ id }) => id);
    if (!ids.includes(one) && !ids.includes(two)) return [];
    // Lines cover the square they pass through, which makes openings a little narrower than they are
    const spare = drawing.picture || best.style === "filled" ? 0 : 0.5;
    const [from, to] = level ? [{ x: x0 - spare, y: my }, { x: x1 + 1 + spare, y: my }] : [{ x: mx, y: y0 - spare }, { x: mx, y: y1 + 1 + spare }];
    // Glass is drawn as a line along the whole opening. One on the face of the wall is a door sill
    let glass = 0;
    const [across, along] = level ? [y1 - y0 + 1, x1 - x0 + 1] : [x1 - x0 + 1, y1 - y0 + 1];
    const face = Math.max(1, Math.round(across * 0.15));
    for (let i = face; i < across - face; i++) {
      let full = 0; for (let j = 0; j < along; j++) full += plan.ink[level ? (y0 + i) * cols + x0 + j : (y0 + j) * cols + x0 + i];
      if (full > along * 0.85) glass++;
    }
    const outer = one === best.outside || two === best.outside;
    return [{ kind: outer ? (glass ? "window" : "door") : hasLeaf(plan, gap) ? "door" : "opening", from: place(from), to: place(to) }];
  });
  const middle = ({ from, to }: { from: Point; to: Point }) => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  const isNew = (spot: Point, near: number) => openings.every(other => { const at = middle(other); return Math.hypot(at.x - spot.x, at.y - spot.y) > near; });
  for (const mark of drawing.marks) {
    const at = middle(mark), long = Math.hypot(mark.to.x - mark.from.x, mark.to.y - mark.from.y);
    const same = openings.find(other => { const spot = middle(other); return Math.hypot(spot.x - at.x, spot.y - at.y) < 0.8; });
    if (same) same.kind = mark.kind; else if (long > 0.3 && long < GATE + 1) openings.push(mark);
  }
  // Panes that aren't blocks: a line on its own layer, or one between the two faces of an outside wall
  for (const { a, b, layer, curve } of drawing.lines) {
    if (curve || isDoorName(layer)) continue;
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    if (long < 0.4 || long > GATE || !isNew(middle({ from: a, to: b }), 0.5)) continue;
    if (isWindowName(layer) || (chosen.has(layer) && best.style === "double" && insideOuterWall(a, b, rooms))) openings.push({ kind: "window", from: a, to: b });
  }
  return { rooms, openings, style: best.style };
}

/** Whether a door is drawn: a line from one end of the opening into the room, at any usual angle. */
function hasLeaf({ ink, cols, rows }: Plan, { x0, y0, x1, y1, level }: Gap): boolean {
  const long = level ? x1 - x0 + 1 : y1 - y0 + 1, [from, to] = level ? [x0, x1] : [y0, y1], [near, far] = level ? [y0, y1] : [x0, x1];
  const inked = (along: number, across: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = Math.round(level ? along : across) + dx, y = Math.round(level ? across : along) + dy;
      if (x >= 0 && y >= 0 && x < cols && y < rows && ink[y * cols + x]) return 1;
    }
    return 0;
  };
  return [[from, 1], [to, -1]].some(([hinge, way]) => [[near, -1], [far, 1], [near, 1], [far, -1]].some(([face, out]) => [90, 75, 60, 45, 30].some(angle => {
    // Two leaves are half as long
    return [0.85, 0.42].some(part => {
      const reach = long * part, [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
      let hits = 0; for (let i = 1; i <= 20; i++) hits += inked(hinge + way * cos * reach * (0.1 + i * 0.045), face + out * sin * reach * (0.1 + i * 0.045));
      return hits >= 18;
    });
  })));
}

/** How far it is through each wall to whatever lies behind it. */
function thicknesses(corners: Point[], { label, rooms, outside }: Attempt, { cols, rows, cell, left, top }: Plan, guides: Guide[]): (number | null)[] {
  const spaces = new Set([outside, ...rooms.map(({ id }) => id)]);
  return corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length], length = Math.hypot(b.x - a.x, b.y - a.y), d = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    const found: number[] = [];
    for (let k = 1; k < 16; k++) {
      const p = { x: a.x + (d.x * length * k) / 16, y: a.y + (d.y * length * k) / 16 };
      for (let away = cell * 1.5; away < 0.75; away += cell / 2) {
        const x = Math.floor((p.x + d.y * away - left) / cell), y = Math.floor((p.y - d.x * away - top) / cell);
        const part = x >= 0 && y >= 0 && x < cols && y < rows ? label[y * cols + x] : outside;
        if (spaces.has(part)) { found.push(away); break; }
      }
    }
    if (found.length < 4) return null;
    const middle = found.sort((p, q) => p - q)[found.length >> 1];
    // The other face, if it was drawn as a line
    let exact = middle, least = Math.max(0.03, cell * 1.5);
    for (const { a: p, b: q } of guides) {
      const size = Math.hypot(q.x - p.x, q.y - p.y);
      if (size < 0.1 || Math.abs(d.x * (q.y - p.y) - d.y * (q.x - p.x)) > size * 0.02) continue;
      const along = ((p.x + q.x) / 2 - a.x) * d.x + ((p.y + q.y) / 2 - a.y) * d.y;
      const away = ((p.x + q.x) / 2 - a.x) * d.y - ((p.y + q.y) / 2 - a.y) * d.x;
      if (along + size / 2 > 0 && along - size / 2 < length && Math.abs(away - middle) < least) [exact, least] = [away, Math.abs(away - middle)];
    }
    return exact;
  });
}

/** Whether a line runs along a wall, just behind its inside face, with no other room behind it. */
function insideOuterWall(a: Point, b: Point, rooms: FoundRoom[]): boolean {
  const long = Math.hypot(b.x - a.x, b.y - a.y), dir = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return rooms.some(({ corners }) => {
    const box = bounds(corners);
    if (middle.x < box.left - 0.5 || middle.x > box.right + 0.5 || middle.y < box.top - 0.5 || middle.y > box.bottom + 0.5) return false;
    return corners.some((p, i) => {
      const q = corners[(i + 1) % corners.length], length = Math.hypot(q.x - p.x, q.y - p.y), d = { x: (q.x - p.x) / length, y: (q.y - p.y) / length };
      if (Math.abs(d.x * dir.y - d.y * dir.x) > 0.02 || length < long + 0.1) return false;
      const along = (middle.x - p.x) * d.x + (middle.y - p.y) * d.y, out = (middle.x - p.x) * d.y - (middle.y - p.y) * d.x;
      if (along < long / 2 || along > length - long / 2 || out < 0.03 || out > 0.45) return false;
      const behind = { x: middle.x + d.y * 0.6, y: middle.y - d.x * 0.6 };
      return !rooms.some(other => contains(other.corners, behind));
    });
  });
}

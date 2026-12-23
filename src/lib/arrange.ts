import { checkRoom, doorSwing, isObstacle, itemShape, passagesOf } from "./clearance";
import type { FurnitureItem, RoomData } from "./design-context";
import { isPointOnItem } from "./geometry";
import { settle, surfaceHeight } from "./placement";
import { area, contains, distanceToEdge, innerPoint, intersect, type Point } from "./polygon";
import { roomOutline, wallLine, wallSides } from "./shape";
import { buildWalls } from "./walls";

/**
 * Arranges the furniture of a room, after "Make it Home" (Yu et al., 2011) and "Interactive Furniture Layout Using Interior
 * Design Guidelines" (Merrell et al., 2011): the rules of thumb of interior design become a cost, and simulated annealing
 * looks for an arrangement that costs little. Things that belong together, such as a bed and its bedside tables, move as one.
 */

/** Built in, or tied to pipes and chimneys */
const FIXED = new Set(["kitchen", "bathroom", "appliance", "heating", "window", "wall-panel", "laundry"]);
const CORNER = new Set(["plant", "planter", "floor-lamp", "statue"]);
const TALL = 1.2;

interface Pose { x: number; y: number; rotation: number }
interface Part { item: FurnitureItem; /** Relative to the main piece, which faces down the plan */ at: Pose }
interface Group { kind: "bed" | "sofa" | "table" | "desk" | "single"; parts: Part[]; /** Another way to put the same pieces */ other?: Part[] }
interface State { x: number; y: number; rotation: number; side: number; variant: boolean }

const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const still: Pose = { x: 0, y: 0, rotation: 0 };

/** Places around a table: its long sides first, then its ends. */
export function seatsAround(table: Pick<FurnitureItem, "width" | "depth">, chairs: Pick<FurnitureItem, "width" | "depth">[]): Pose[] {
  const long = table.width >= table.depth, [length, across] = long ? [table.width, table.depth] : [table.depth, table.width];
  const wide = Math.max(0.5, ...chairs.map(({ width }) => width)) + 0.08;
  const perSide = Math.max(1, Math.floor(length / wide));
  const onSides = Math.min(chairs.length, perSide * 2), first = Math.ceil(onSides / 2);
  return chairs.map((chair, i) => {
    // Pushed a little under the table
    const out = (edge: number) => edge / 2 + chair.depth / 2 - 0.12;
    let pose: Pose;
    if (i < onSides) {
      const near = i < first, count = near ? first : onSides - first, n = near ? i : i - first;
      pose = { x: ((n + 0.5) / count - 0.5) * length, y: (near ? -1 : 1) * out(across), rotation: near ? 0 : 180 };
    } else pose = { x: ((i - onSides) % 2 ? 1 : -1) * out(length), y: (Math.floor((i - onSides) / 2) - Math.floor((chairs.length - onSides - 1) / 4)) * wide, rotation: (i - onSides) % 2 ? 90 : 270 };
    // A table that is longer front to back is the same thing, turned
    return long ? pose : { x: -pose.y, y: pose.x, rotation: (pose.rotation + 90) % 360 };
  });
}

/** Puts together what belongs together. */
function groupsOf(items: FurnitureItem[]): Group[] {
  const left = [...items].sort((a, b) => b.width * b.depth - a.width * a.depth), groups: Group[] = [];
  const take = (types: string[], count = Infinity, fits: (item: FurnitureItem) => boolean = () => true) => {
    const taken: FurnitureItem[] = [];
    for (let i = 0; i < left.length && taken.length < count;) if (types.includes(left[i].type) && fits(left[i])) taken.push(...left.splice(i, 1)); else i++;
    return taken;
  };

  for (const bed of take(["bed"])) {
    const parts: Part[] = [{ item: bed, at: still }];
    take(["headboard"], 1).forEach(item => parts.push({ item, at: { x: 0, y: -bed.depth / 2 + item.depth / 2, rotation: 0 } }));
    take(["nightstand"], 2).forEach((item, i) => parts.push({ item, at: { x: (i ? 1 : -1) * (bed.width / 2 + 0.05 + item.width / 2), y: -bed.depth / 2 + item.depth / 2, rotation: 0 } }));
    take(["bench", "ottoman"], 1, item => item.width <= bed.width + 0.3).forEach(item => parts.push({ item, at: { x: 0, y: bed.depth / 2 + 0.08 + item.depth / 2, rotation: 0 } }));
    take(["rug"], 1).forEach(item => parts.push({ item, at: { x: 0, y: bed.depth / 2 - item.depth * 0.2, rotation: item.depth > item.width ? 90 : 0 } }));
    groups.push({ kind: "bed", parts });
  }
  for (const table of take(["dining-table"])) {
    const chairs = take(["dining-chair"], Math.max(2, Math.round((table.width + table.depth) / 0.5)));
    groups.push({ kind: "table", parts: [{ item: table, at: still }, ...seatsAround(table, chairs).map((at, i) => ({ item: chairs[i], at }))] });
  }
  /** The chair that goes with a desk, however it is listed */
  const chairFor = () => {
    const chair = take(["office-chair"], 1);
    if (!chair.length) chair.push(...take(["armchair", "dining-chair"], 1, ({ name }) => /office|desk|executive|computer|task/i.test(name)));
    if (!chair.length) chair.push(...take(["dining-chair"], 1));
    return chair;
  };
  for (const desk of take(["desk"])) groups.push({ kind: "desk", parts: [{ item: desk, at: still }, ...chairFor().map(item => ({ item, at: { x: 0, y: desk.depth / 2 + item.depth / 2 - 0.1, rotation: 180 } }))] });
  take(["sofa"]).forEach((sofa, index) => {
    const parts: Part[] = [{ item: sofa, at: still }];
    const table = index === 0 ? take(["coffee-table"], 1)[0] : undefined;
    const middle = sofa.depth / 2 + 0.42 + (table?.depth ?? 0.6) / 2;
    if (table) parts.push({ item: table, at: { x: 0, y: middle, rotation: 0 } });
    if (index === 0) take(["rug"], 1).forEach(item => parts.push({ item, at: { x: 0, y: middle, rotation: item.depth > item.width ? 90 : 0 } }));
    take(["side-table"], 1).forEach(item => parts.push({ item, at: { x: sofa.width / 2 + 0.05 + item.width / 2, y: 0, rotation: 0 } }));
    const chairs = index === 0 ? take(["armchair"], 2) : [], wide = Math.max(sofa.width, table?.width ?? 0) / 2;
    const beside = chairs.map((item, i): Part => ({ item, at: { x: (i ? -1 : 1) * (wide + 0.1 + item.depth / 2), y: middle + 0.1, rotation: i ? 270 : 90 } }));
    const facing = chairs.map((item, i): Part => ({ item, at: { x: chairs.length > 1 ? (i ? -1 : 1) * (item.width / 2 + 0.15) : 0, y: middle + (table?.depth ?? 0.6) / 2 + 0.42 + item.depth / 2, rotation: 180 } }));
    groups.push({ kind: "sofa", parts: [...parts, ...beside], ...(chairs.length && { other: [...parts, ...facing] }) });
  });
  left.forEach(item => groups.push({ kind: "single", parts: [{ item, at: item.depth > item.width && item.type === "rug" ? { ...still, rotation: 90 } : still }] }));
  return groups;
}

const place = ({ x, y, rotation }: Pose, at: Pose): Pose => {
  const turn = (rotation * Math.PI) / 180, [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: x + at.x * cos - at.y * sin, y: y + at.x * sin + at.y * cos, rotation: (((rotation + at.rotation) % 360) + 360) % 360 };
};
const placed = (group: Group, state: State): FurnitureItem[] =>
  (state.variant && group.other ? group.other : group.parts).map(({ item, at }) => { const { x, y, rotation } = place(state, at); return { ...item, position: { x, y }, rotation }; });

interface Shape { item: FurnitureItem; corners: Point[]; box: [number, number, number, number]; square: boolean }
const shapeOf = (item: FurnitureItem, front = 0): Shape => box(item, itemShape(item, front), (item.rotation ?? 0) % 90 === 0);
function box(item: FurnitureItem, corners: Point[], square: boolean): Shape {
  const xs = corners.map(p => p.x), ys = corners.map(p => p.y);
  return { item, corners, square, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
function overlap(a: Shape, b: Shape): number {
  const wide = Math.min(a.box[2], b.box[2]) - Math.max(a.box[0], b.box[0]), long = Math.min(a.box[3], b.box[3]) - Math.max(a.box[1], b.box[1]);
  if (wide <= 0.001 || long <= 0.001) return 0;
  if (a.square && b.square) return wide * long;
  const both = intersect(a.corners, b.corners);
  return both ? area(both) : 0;
}

const FRONT: Partial<Record<string, number>> = { wardrobe: 0.7, dresser: 0.6, "tv-unit": 0.5, bookcase: 0.6, cabinet: 0.6, desk: 0.7, armchair: 0.4 };

/** Pieces that belong near others */
const COMPANY: Record<string, string[]> = {
  nightstand: ["bed"], bench: ["bed", "dining-table"], "side-table": ["sofa", "armchair"], "coffee-table": ["sofa"], armchair: ["coffee-table", "sofa"], "floor-lamp": ["armchair", "sofa"],
  "dining-chair": ["dining-table"], "office-chair": ["desk"], "bar-stool": ["kitchen", "dining-table"], ottoman: ["armchair", "sofa", "bed"],
};

/**
 * A new arrangement of the same furniture. Another seed gives another one. Pieces that are built in, hang or lie on something else stay as they belong.
 * With `only`, everything but these pieces stays where it is.
 */
export function arrangeRoom(data: RoomData, rooms: RoomData[] = [data], seed = 1, only?: Set<string>): FurnitureItem[] {
  const { room, furniture } = data;
  const positioned = furniture.filter(item => item.position);
  const resting = new Map<string, FurnitureItem>();
  positioned.filter(item => item.mount === "top" || item.mount === "ceiling").forEach(item => {
    // A lamp over the dining table stays over it
    const under = positioned.find(other => other !== item && (item.mount !== "ceiling" || other.type === "dining-table") && other.mount !== "top" && other.mount !== "wall" && other.mount !== "ceiling" && other.type !== "rug" && isPointOnItem({ x: item.position!.x - other.position!.x, y: item.position!.y - other.position!.y }, other, other.rotation));
    if (under) resting.set(item.id, under);
  });
  const moves = (item: FurnitureItem) => only ? only.has(item.id) : (item.mount ?? "floor") === "floor" && (item.elevation ?? 0) < 0.05 && !FIXED.has(item.type) && !(item.type === "bar-stool" && furniture.some(({ type }) => type === "kitchen"));
  const groups = groupsOf(positioned.filter(moves));
  if (!groups.length) return furniture;

  const outline = roomOutline(room), middle = { x: room.width / 2, y: room.length / 2 };
  const lines = wallSides(room).map(side => wallLine(room, side));
  const turns = lines.map(({ normal }) => (Math.round((Math.atan2(-normal.x, normal.y) * 180) / Math.PI) + 360) % 360);
  const zone = (line: (typeof lines)[number], from: number, to: number, deep: number): Shape => {
    const at = (a: number, b: number) => ({ x: line.x + line.dir.x * a + line.normal.x * b, y: line.y + line.dir.y * a + line.normal.y * b });
    return box({} as FurnitureItem, [at(from, 0), at(to, 0), at(to, deep), at(from, deep)], Math.abs(line.dir.x * line.dir.y) < 0.001);
  };
  const doors = passagesOf(data, rooms).map(passage => zone(passage.line, passage.opening.start, passage.opening.end, doorSwing(passage) ? passage.opening.end - passage.opening.start + 0.1 : 0.8));
  const windows = (room.features ?? []).filter(({ type, wall }) => type === "window" && wallSides(room).includes(wall)).map(({ wall, position, width, elevation }) => ({ low: elevation, shape: zone(wallLine(room, wall), position - width / 2, position + width / 2, 0.35) }));
  const fixed = positioned.filter(item => !moves(item));
  const walls = fixed.filter(isObstacle).map(item => shapeOf(item));
  // Pictures and lamps on the wall shouldn't end up behind a wardrobe
  const hung = fixed.filter(item => item.mount === "wall" && !isObstacle(item)).map(item => ({ low: item.elevation ?? 0, shape: shapeOf(item, 0.2) }));
  const companyOf = ({ type }: FurnitureItem) => (only && COMPANY[type] ? COMPANY[type].map(other => fixed.filter(item => item.type === other)).find(found => found.length) : undefined);
  const cooking = fixed.filter(item => isObstacle(item) && item.mount !== "wall" && (item.type === "kitchen" || item.type === "appliance" || item.type === "bathroom")).map(item => shapeOf(item, 0.9));
  const focus = fixed.find(({ type }) => type === "heating" || type === "tv");

  interface Shapes { solid: Shape[]; fronts: Shape[]; rugs: Shape[]; cost: number }
  /** What a group costs by itself */
  const measure = (group: Group, state: State): Shapes => {
    const items = placed(group, state), solid = items.filter(isObstacle).map(item => shapeOf(item));
    const fronts = items.flatMap(item => (FRONT[item.type] ? [shapeOf(item, FRONT[item.type])] : []));
    let cost = 0;
    for (const { corners, item } of solid) {
      for (const corner of corners) if (!contains(outline, corner)) cost += 6 * Math.max(0, distanceToEdge(outline, corner) - 0.004);
      if (outline.length > 4) for (const corner of outline) if (contains(corners, corner)) cost += 6 * distanceToEdge(corners, corner);
      const top = (item.elevation ?? 0) + item.height;
      for (const { low, shape } of windows) if (top > low + 0.2) cost += overlap(shapeOf(item), shape) * (top > TALL ? 12 : 3);
      for (const { low, shape } of hung) if (top > low) cost += overlap(shapeOf(item), shape) * 6;
    }
    for (const shape of solid) { for (const door of doors) cost += overlap(shape, door) * 25; for (const wall of walls) cost += overlap(shape, wall) * 25; }
    for (const front of fronts) for (const wall of walls) cost += overlap(front, wall) * 5;
    // Rugs may lie under things, but not under walls
    for (const item of items) if (item.type === "rug") for (const corner of itemShape(item)) if (!contains(outline, corner)) cost += 5 * distanceToEdge(outline, corner);
    for (const shape of solid) for (const cook of cooking) cost += overlap(shape, cook) * 8;
    const main = items[0], toMiddle = Math.hypot(state.x - middle.x, state.y - middle.y) / Math.max(room.width, room.length);
    if (group.kind === "table") cost += toMiddle * 1.5;
    if (group.kind === "single" && main.type === "rug") cost += toMiddle * 2;
    const company = companyOf(main);
    if (company) {
      cost += Math.min(...company.map(other => Math.hypot(state.x - other.position!.x, state.y - other.position!.y) - Math.min(other.width, other.depth) / 2)) * 2;
      if (/chair|stool/.test(main.type)) cost += Math.min(...company.map(other => facing(main, other.position!, 0)));
    } else if (CORNER.has(main.type)) cost += Math.min(...outline.map(corner => Math.hypot(corner.x - state.x, corner.y - state.y))) * 0.6;
    if (group.kind === "bed") {
      // In the middle of its wall, and seen from the door rather than beside it
      const line = lines[state.side];
      cost += Math.abs((state.x - line.x) * line.dir.x + (state.y - line.y) * line.dir.y - line.length / 2) / line.length;
      for (const door of doors) cost += Math.max(0, 1.6 - Math.hypot((door.box[0] + door.box[2]) / 2 - state.x, (door.box[1] + door.box[3]) / 2 - state.y)) * 0.8;
    }
    if (focus && group.kind === "sofa") cost += facing(main, focus.position!);
    return { solid, fronts, rugs: group.kind === "single" ? [] : items.filter(({ type }) => type === "rug").map(item => shapeOf(item)), cost };
  };
  /** Grows as something looks away from a point, or is too close or far for comfort */
  const facing = (item: FurnitureItem, point: Point, near = 1.8) => {
    const turn = ((item.rotation ?? 0) * Math.PI) / 180, [dx, dy] = [point.x - item.position!.x, point.y - item.position!.y], away = Math.hypot(dx, dy) || 1;
    return (1 - (-Math.sin(turn) * dx + Math.cos(turn) * dy) / away) * 2.5 + Math.max(0, near - away) + Math.max(0, away - 4) * 0.5;
  };
  /** What two groups cost together */
  const between = (a: Group, b: Group, one: Shapes, two: Shapes) => {
    let cost = 0;
    for (const x of one.solid) for (const y of two.solid) { cost += overlap(x, y) * 25; }
    for (const x of one.fronts) for (const y of two.solid) cost += overlap(x, y) * 4;
    for (const x of two.fronts) for (const y of one.solid) cost += overlap(x, y) * 4;
    // The place around a sofa or bed is theirs
    for (const x of one.rugs) for (const y of two.solid) cost += overlap(x, y) * 3;
    for (const x of two.rugs) for (const y of one.solid) cost += overlap(x, y) * 3;
    const tv = a.parts[0].item.type === "tv-unit" ? one : b.parts[0].item.type === "tv-unit" ? two : null;
    const seat = a.kind === "sofa" ? one : b.kind === "sofa" ? two : null;
    if (tv && seat && tv !== seat) cost += facing(seat.solid[0].item, tv.solid[0].item.position!) + facing(tv.solid[0].item, seat.solid[0].item.position!);
    return cost;
  };

  const against = (group: Group, side: number, share: number, variant: boolean): State => {
    const line = lines[side], { width, depth } = group.parts[0].item, reach = Math.min(width / 2, line.length / 2);
    const a = reach + share * (line.length - 2 * reach), b = depth / 2 + 0.01;
    return { side, variant, rotation: turns[side], x: line.x + line.dir.x * a + line.normal.x * b, y: line.y + line.dir.y * a + line.normal.y * b };
  };
  const anywhere = (side: number, variant: boolean, next: () => number): State => ({ side, variant, rotation: turns[side], x: next() * room.width, y: next() * room.length });

  function anneal(next: () => number): { states: State[]; cost: number } {
    const pick = (count: number) => Math.min(count - 1, Math.floor(next() * count));
    const fresh = (group: Group): State => {
      const variant = !!group.other && next() < 0.5, side = pick(lines.length);
      const free = group.kind === "table" || group.parts[0].item.type === "rug" ? 0.95 : group.kind === "sofa" ? 0.35 : companyOf(group.parts[0].item) ? 0.7 : 0;
      return next() < free ? anywhere(side, variant, next) : against(group, side, CORNER.has(group.parts[0].item.type) ? Math.round(next()) : next(), variant);
    };
    const states = groups.map(fresh), shapes = groups.map((group, i) => measure(group, states[i]));
    const costOf = (i: number, own: Shapes) => groups.reduce((sum, other, j) => (j === i ? sum : sum + between(groups[i], other, own, shapes[j])), own.cost);
    const rounds = 700 + groups.length * 450;
    for (let round = 0; round < rounds; round++) {
      const heat = 4 * 0.003 ** (round / rounds), i = pick(groups.length), before = states[i];
      let state: State;
      if (next() < 0.35 + 0.4 * (round / rounds)) {
        // A small step along its wall, or in any direction when it stands free
        const line = lines[before.side], step = (next() - 0.5) * (0.2 + heat), free = Math.abs((before.x - line.x) * line.normal.x + (before.y - line.y) * line.normal.y - groups[i].parts[0].item.depth / 2) > 0.05;
        if (free) state = { ...before, x: before.x + step, y: before.y + (next() - 0.5) * (0.2 + heat) };
        else {
          const reach = Math.min(groups[i].parts[0].item.width / 2, line.length / 2), a = (before.x - line.x) * line.dir.x + (before.y - line.y) * line.dir.y + step;
          state = against(groups[i], before.side, line.length - 2 * reach > 0.01 ? Math.min(1, Math.max(0, (a - reach) / (line.length - 2 * reach))) : 0.5, before.variant);
        }
      } else state = fresh(groups[i]);
      const own = measure(groups[i], state), change = costOf(i, own) - costOf(i, shapes[i]);
      if (change <= 0 || next() < Math.exp(-change / heat)) { states[i] = state; shapes[i] = own; }
    }
    const cost = groups.reduce((sum, group, i) => sum + shapes[i].cost + groups.slice(i + 1).reduce((more, other, j) => more + between(group, other, shapes[i], shapes[i + 1 + j]), 0), 0);
    return { states, cost };
  }

  const round = (value: number) => Math.round(value * 100) / 100;
  const finish = (states: State[]): FurnitureItem[] => {
    const now = new Map(groups.flatMap((group, i) => placed(group, states[i])).map(item => [item.id, { ...item, position: { x: round(item.position!.x), y: round(item.position!.y) } }]));
    return furniture.map(item => {
      const under = resting.get(item.id), moved = under && now.get(under.id);
      if (!under || !moved) return now.get(item.id) ?? item;
      // Lamps and vases go along with what they stand on
      const turn = (moved.rotation ?? 0) - (under.rotation ?? 0), at = place({ ...moved.position!, rotation: turn }, { x: item.position!.x - under.position!.x, y: item.position!.y - under.position!.y, rotation: item.rotation ?? 0 });
      return { ...item, position: { x: round(at.x), y: round(at.y) }, rotation: at.rotation };
    });
  };

  // The search only knows about pieces. The best few are then tried on for walking space
  const tries = Array.from({ length: 6 }, (_, i) => anneal(random(seed * 7919 + i * 104729))).sort((a, b) => a.cost - b.cost).slice(0, 4);
  const judged = tries.map(({ states, cost }) => {
    const result = finish(states);
    return { result, cost: cost + checkRoom({ ...data, furniture: result }, rooms).reduce((sum, { level }) => sum + (level === "stop" ? 6 : 1), 0) };
  });
  return judged.reduce((best, one) => (one.cost < best.cost ? one : best)).result;
}

/** Where a new piece fits best: chairs at the table, lamps on a bedside table, pictures where nothing hangs yet. */
export function findPlace(item: FurnitureItem, data: RoomData, rooms: RoomData[] = [data]): Partial<FurnitureItem> {
  const { room, furniture } = data;
  const placedItems = furniture.filter(other => other.position), middle = room.outline ? innerPoint(room.outline) : { x: room.width / 2, y: room.length / 2 };
  if (item.mount === "top") {
    const taken = (support: FurnitureItem) => placedItems.filter(other => other.mount === "top" && isPointOnItem({ x: other.position!.x - support.position!.x, y: other.position!.y - support.position!.y }, support, support.rotation)).length;
    const liked = item.type === "table-lamp" ? ["nightstand", "side-table", "desk", "console-table", "dresser"] : item.type === "pillow" ? ["bed", "sofa", "armchair"] : ["dining-table", "coffee-table", "console-table", "dresser", "side-table"];
    const supports = placedItems.filter(other => surfaceHeight(other) !== null && other.width >= item.width && other.depth >= item.depth * 0.9);
    const rank = (support: FurnitureItem) => taken(support) * 10 + (liked.includes(support.type) ? liked.indexOf(support.type) : 6);
    const best = supports.sort((a, b) => rank(a) - rank(b))[0];
    return settle(item, best?.position ?? middle, room, furniture);
  }
  if (item.mount === "wall") {
    const low = item.elevation ?? 1.2, high = low + item.height;
    const walls = buildWalls(data, rooms);
    const things = placedItems.filter(other => other.mount !== "top" && other.mount !== "ceiling" && other.type !== "rug" && (other.elevation ?? 0) < high && (other.elevation ?? 0) + other.height > low + 0.05).map(other => itemShape(other, 0.05));
    let best: { cost: number; at: Point } | null = null;
    for (const side of wallSides(room)) {
      const { x, y, dir, normal, length } = wallLine(room, side);
      if (length < item.width) continue;
      const spots = Math.max(1, Math.round((length - item.width) / 0.2));
      for (let i = 0; i <= spots; i++) {
        const along = item.width / 2 + ((length - item.width) * i) / spots, [from, to] = [along - item.width / 2, along + item.width / 2];
        const at = (a: number, b: number) => ({ x: x + dir.x * a + normal.x * b, y: y + dir.y * a + normal.y * b });
        const zone = [at(from, 0), at(to, 0), at(to, Math.max(0.1, item.depth)), at(from, Math.max(0.1, item.depth))];
        let cost = Math.abs(along - length / 2) / length - length * 0.02;
        for (const { start, end, bottom, top } of walls[side].openings) if (bottom < high && top > low) cost += Math.max(0, Math.min(end, to) - Math.max(start, from)) * 10;
        for (const thing of things) { const both = intersect(zone, thing); if (both) cost += 3 + area(both) * 10; }
        // Above a bed, sofa or table a picture has a reason to be there
        for (const other of placedItems) if (["bed", "sofa", "dresser", "console-table", "desk"].includes(other.type)) cost += Math.min(0, Math.hypot(at(along, 0.4).x - other.position!.x, at(along, 0.4).y - other.position!.y) - 1) * 0.5;
        if (!best || cost < best.cost) best = { cost, at: at(along, 0.01) };
      }
    }
    return settle(item, best?.at ?? { x: room.width / 2, y: 0 }, room, furniture);
  }
  if (item.mount === "ceiling" || item.type === "rug") return settle(item, middle, room, furniture);
  const added = { ...item, position: middle, rotation: 0 };
  const { position, rotation } = arrangeRoom({ ...data, furniture: [...furniture, added] }, rooms, furniture.length + 1, new Set([item.id])).find(({ id }) => id === item.id)!;
  return { ...settle({ ...item, rotation }, position!, room, furniture), rotation };
}

export type Surface = "grass" | "paving" | "brick" | "cobble" | "gravel" | "concrete" | "asphalt" | "decking" | "water" | "soil";
export type BarrierStyle = "picket" | "panel" | "rail" | "metal" | "mesh" | "wall" | "brick" | "hedge";
export type GateStyle = "single" | "double" | "sliding";
export type PropStyle = "tree" | "conifer" | "bush" | "lamp";

interface Base { id: string; name: string; color: string }
/** A flat piece of ground. `x` and `z` are its top-left corner on the plan. */
export interface Ground extends Base { kind: "ground"; surface: Surface; x: number; z: number; width: number; length: number }
export interface Gate { id: string; style: GateStyle; /** Centre, measured from the start of the fence */ position: number; width: number }
export interface Barrier extends Base { kind: "barrier"; style: BarrierStyle; x1: number; z1: number; x2: number; z2: number; height: number; gates: Gate[] }
export interface Prop extends Base { kind: "prop"; style: PropStyle; x: number; z: number; height: number }
export type OutdoorItem = Ground | Barrier | Prop;

export interface Point { x: number; y: number }
export interface Box { left: number; top: number; right: number; bottom: number }
export type Grip = "move" | "start" | "end" | "nw" | "ne" | "se" | "sw";

export const SURFACES: Record<Surface, { label: string; color: string }> = {
  grass: { label: "Grass", color: "#6f9455" },
  paving: { label: "Paving tiles", color: "#c9c2b4" },
  brick: { label: "Brick paving", color: "#a9644c" },
  cobble: { label: "Cobblestones", color: "#8f8b84" },
  gravel: { label: "Gravel", color: "#b9ae9a" },
  concrete: { label: "Concrete", color: "#b4b4b0" },
  asphalt: { label: "Asphalt", color: "#4b4d50" },
  decking: { label: "Wood decking", color: "#a47b52" },
  water: { label: "Water", color: "#4fa3bd" },
  soil: { label: "Soil", color: "#6b4a34" },
};

export const BARRIERS: Record<BarrierStyle, { label: string; color: string; height: number; thickness: number }> = {
  picket: { label: "Picket fence", color: "#f1ede4", height: 1, thickness: 0.08 },
  panel: { label: "Wood panel fence", color: "#94683f", height: 1.8, thickness: 0.08 },
  rail: { label: "Post and rail fence", color: "#8a6742", height: 1.2, thickness: 0.1 },
  metal: { label: "Metal railings", color: "#2b2f33", height: 1.5, thickness: 0.05 },
  mesh: { label: "Wire mesh fence", color: "#7f8a8c", height: 1.8, thickness: 0.05 },
  wall: { label: "Plastered wall", color: "#e4ddcf", height: 1.8, thickness: 0.2 },
  brick: { label: "Brick wall", color: "#a45f48", height: 1.8, thickness: 0.22 },
  hedge: { label: "Hedge", color: "#4c7440", height: 1.5, thickness: 0.6 },
};

export const GATES: Record<GateStyle, { label: string; width: number }> = {
  single: { label: "Single gate", width: 1 },
  double: { label: "Double gate", width: 3 },
  sliding: { label: "Sliding gate", width: 3.5 },
};

export const PROPS: Record<PropStyle, { label: string; color: string; height: number }> = {
  tree: { label: "Tree", color: "#5b8447", height: 4.5 },
  conifer: { label: "Conifer", color: "#3f6b4a", height: 5 },
  bush: { label: "Bush", color: "#5f8a4c", height: 0.9 },
  lamp: { label: "Garden lamp", color: "#2b2f33", height: 2.2 },
};

const ground = (name: string, surface: Surface, width: number, length: number) =>
  ({ kind: "ground", name, surface, width, length, color: SURFACES[surface].color }) as const;

/** Everything that can be added outside, grouped for the library. */
export const OUTDOOR_LIBRARY = [
  {
    label: "Ground",
    items: [
      ground("Driveway", "asphalt", 3, 6), ground("Patio", "paving", 4, 3), ground("Path", "brick", 1, 4),
      ground("Lawn", "grass", 6, 5), ground("Deck", "decking", 4, 3), ground("Gravel area", "gravel", 3, 3),
      ground("Pool", "water", 3, 6), ground("Flower bed", "soil", 3, 1),
    ],
  },
  { label: "Fences and walls", items: (Object.keys(BARRIERS) as BarrierStyle[]).map(style => ({ kind: "barrier", name: BARRIERS[style].label, style, color: BARRIERS[style].color }) as const) },
  { label: "Plants and lights", items: (Object.keys(PROPS) as PropStyle[]).map(style => ({ kind: "prop", name: PROPS[style].label, style, color: PROPS[style].color }) as const) },
];
export type LibraryItem = (typeof OUTDOOR_LIBRARY)[number]["items"][number];

/** Places a new item just below the house on the plan. */
export function createOutdoor(item: LibraryItem, id: string, house: Box): OutdoorItem {
  const x = Math.round((house.left + house.right) / 2);
  const z = Math.ceil(house.bottom + 0.5);
  if (item.kind === "ground") return { ...item, id, x: x - item.width / 2, z };
  if (item.kind === "barrier") return { ...item, id, x1: x - 2, z1: z + 1, x2: x + 2, z2: z + 1, height: BARRIERS[item.style].height, gates: [] };
  return { ...item, id, x, z: z + 1, height: PROPS[item.style].height };
}

/** Four fences around a box, with a gate in the one below the house. */
export function encloseWith(style: BarrierStyle, box: Box, newId: () => string): Barrier[] {
  const { left, top, right, bottom } = box;
  const { label, color, height } = BARRIERS[style];
  const side = (name: string, x1: number, z1: number, x2: number, z2: number): Barrier =>
    ({ kind: "barrier", id: newId(), name: `${label}, ${name}`, style, color, height, x1, z1, x2, z2, gates: [] });
  const front = side("bottom", left, bottom, right, bottom);
  front.gates.push({ id: newId(), style: "double", position: (right - left) / 2, width: Math.min(GATES.double.width, (right - left) / 2) });
  return [side("top", left, top, right, top), side("left", left, top, left, bottom), side("right", right, top, right, bottom), front];
}

export const barrierLength = ({ x1, z1, x2, z2 }: Barrier) => Math.hypot(x2 - x1, z2 - z1);

export function itemBox(item: OutdoorItem): Box {
  if (item.kind === "ground") return { left: item.x, top: item.z, right: item.x + item.width, bottom: item.z + item.length };
  if (item.kind === "prop") return { left: item.x - 0.6, top: item.z - 0.6, right: item.x + 0.6, bottom: item.z + 0.6 };
  return { left: Math.min(item.x1, item.x2), top: Math.min(item.z1, item.z2), right: Math.max(item.x1, item.x2), bottom: Math.max(item.z1, item.z2) };
}

export const joinBoxes = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map(b => b.left)), top: Math.min(...boxes.map(b => b.top)),
  right: Math.max(...boxes.map(b => b.right)), bottom: Math.max(...boxes.map(b => b.bottom)),
});

/** The handles shown on a selected item. */
export function gripsOf(item: OutdoorItem): { grip: Grip; x: number; y: number }[] {
  if (item.kind === "prop") return [];
  if (item.kind === "barrier") return [{ grip: "start", x: item.x1, y: item.z1 }, { grip: "end", x: item.x2, y: item.z2 }];
  const { left, top, right, bottom } = itemBox(item);
  return [{ grip: "nw", x: left, y: top }, { grip: "ne", x: right, y: top }, { grip: "se", x: right, y: bottom }, { grip: "sw", x: left, y: bottom }];
}

function isOn(item: OutdoorItem, point: Point, reach: number) {
  if (item.kind === "prop") return Math.hypot(point.x - item.x, point.y - item.z) < 0.6 + reach / 2;
  if (item.kind === "ground") return point.x >= item.x && point.x <= item.x + item.width && point.y >= item.z && point.y <= item.z + item.length;
  const length = barrierLength(item) || 1;
  const along = ((point.x - item.x1) * (item.x2 - item.x1) + (point.y - item.z1) * (item.z2 - item.z1)) / length;
  const t = Math.min(Math.max(along / length, 0), 1);
  const away = Math.hypot(point.x - item.x1 - t * (item.x2 - item.x1), point.y - item.z1 - t * (item.z2 - item.z1));
  return away < BARRIERS[item.style].thickness / 2 + reach;
}

/** What a press on the plan touches: handles first, then plants, fences and ground, newest first. */
export function hitOutdoor(items: OutdoorItem[], point: Point, selectedId: string | null, reach = 0.2): { item: OutdoorItem; grip: Grip } | null {
  const selected = items.find(item => item.id === selectedId);
  const grip = selected && gripsOf(selected).find(g => Math.hypot(g.x - point.x, g.y - point.y) < reach * 1.5)?.grip;
  if (selected && grip) return { item: selected, grip };
  for (const kind of ["prop", "barrier", "ground"]) {
    const item = [...items].reverse().find(candidate => candidate.kind === kind && isOn(candidate, point, reach));
    if (item) return { item, grip: "move" };
  }
  return null;
}

/** The corner or point that follows the pointer while an item is moved. */
export const anchorOf = (item: OutdoorItem): Point => (item.kind === "barrier" ? { x: item.x1, y: item.z1 } : { x: item.x, y: item.z });

const MIN_SIZE = 0.5;

/** Moves an item, or one of its handles, to a point on the plan. */
export function dragOutdoor(item: OutdoorItem, grip: Grip, to: Point): OutdoorItem {
  if (item.kind === "prop") return { ...item, x: to.x, z: to.y };
  if (item.kind === "barrier") {
    if (grip === "move") return { ...item, x1: to.x, z1: to.y, x2: item.x2 + to.x - item.x1, z2: item.z2 + to.y - item.z1 };
    const next = grip === "start" ? { ...item, x1: to.x, z1: to.y } : { ...item, x2: to.x, z2: to.y };
    return barrierLength(next) < MIN_SIZE ? item : next;
  }
  if (grip === "move") return { ...item, x: to.x, z: to.y };
  const box = itemBox(item);
  if (grip === "nw" || grip === "sw") box.left = Math.min(to.x, box.right - MIN_SIZE);
  else box.right = Math.max(to.x, box.left + MIN_SIZE);
  if (grip === "nw" || grip === "ne") box.top = Math.min(to.y, box.bottom - MIN_SIZE);
  else box.bottom = Math.max(to.y, box.top + MIN_SIZE);
  return { ...item, x: box.left, z: box.top, width: box.right - box.left, length: box.bottom - box.top };
}

/** Turns an item a quarter turn around its middle. */
export function turnOutdoor(item: OutdoorItem): OutdoorItem {
  if (item.kind === "prop") return item;
  const box = itemBox(item);
  const x = (box.left + box.right) / 2;
  const z = (box.top + box.bottom) / 2;
  if (item.kind === "ground") return { ...item, x: x - item.length / 2, z: z - item.width / 2, width: item.length, length: item.width };
  return { ...item, x1: x - (item.z1 - z), z1: z + (item.x1 - x), x2: x - (item.z2 - z), z2: z + (item.x2 - x) };
}

/** Sets a fence's length, keeping its start and direction. */
export function resizeBarrier(item: Barrier, length: number): Barrier {
  const scale = length / (barrierLength(item) || 1);
  return { ...item, x2: item.x1 + (item.x2 - item.x1) * scale, z2: item.z1 + (item.z2 - item.z1) * scale };
}

export interface Span { start: number; end: number }

/** Splits a fence into solid stretches and gates. A gate that would overlap the one before it is left out. */
export function barrierSpans(item: Barrier): { solid: Span[]; gates: (Span & { gate: Gate })[] } {
  const length = barrierLength(item);
  const solid: Span[] = [];
  const gates: (Span & { gate: Gate })[] = [];
  let from = 0;
  const fitted = item.gates.map(gate => {
    const width = Math.min(gate.width, length);
    const centre = Math.min(Math.max(gate.position, width / 2), length - width / 2);
    return { gate, start: centre - width / 2, end: centre + width / 2 };
  }).sort((a, b) => a.start - b.start);
  for (const span of fitted) {
    if (span.start < from - 1e-6) continue;
    if (span.start - from > 0.01) solid.push({ start: from, end: span.start });
    gates.push(span);
    from = span.end;
  }
  if (length - from > 0.01) solid.push({ start: from, end: length });
  return { solid, gates };
}

import type { FurnitureItem } from "./design-context";
import { isPointOnItem, rotatedFootprint } from "./geometry";
import type { MaterialId } from "./materials";

export type Surface = "grass" | "paving" | "brick" | "cobble" | "gravel" | "concrete" | "asphalt" | "decking" | "water" | "soil";
export type BarrierStyle = "picket" | "panel" | "rail" | "metal" | "mesh" | "wall" | "brick" | "hedge" | "slat" | "glass";
export type GateStyle = "single" | "double" | "sliding";
export type PropStyle = "tree" | "conifer" | "bush" | "lamp";

export type StructureStyle = "balcony" | "stairs" | "steps" | "ramp" | "slab" | "column" | "pergola" | "block" | "screen" | "lift";
export type Railing = "glass" | "bars" | "solid" | "none";

interface Base { id: string; name: string; color: string; /** Floor it stands on; missing means the ground */ level?: number }
/** A flat piece of ground. `x` and `z` are its top-left corner on the plan. */
export interface Ground extends Base { kind: "ground"; surface: Surface; x: number; z: number; width: number; length: number }
export interface Gate { id: string; style: GateStyle; /** Centre, measured from the start of the fence */ position: number; width: number }
export interface Barrier extends Base { kind: "barrier"; style: BarrierStyle; x1: number; z1: number; x2: number; z2: number; height: number; gates: Gate[] }
export interface Prop extends Base { kind: "prop"; style: PropStyle; x: number; z: number; height: number }
/** Built parts of the house or garden. Turned to 0, stairs climb and balconies open towards the top of the plan. */
export interface Structure extends Base {
  kind: "structure"; style: StructureStyle; x: number; z: number; width: number; length: number;
  height: number;
  /** Quarter turns clockwise */
  turn: number;
  /** Height of its underside above the floor */
  base?: number;
  railing?: Railing;
  material?: MaterialId;
}
/** A 3D model from the library standing outside. `x` and `z` are its middle, and turning works as it does in rooms. */
export interface Model extends Base, Pick<FurnitureItem, "type" | "width" | "depth" | "height" | "rotation" | "elevation" | "mount" | "modelUrl" | "modelRotationOffset" | "natural" | "originalColor" | "catalogId"> {
  kind: "model"; x: number; z: number;
}
export type OutdoorItem = Ground | Barrier | Prop | Structure | Model;

export interface Point { x: number; y: number }
export interface Box { left: number; top: number; right: number; bottom: number }
export type Grip = "move" | "turn" | "start" | "end" | "nw" | "ne" | "se" | "sw";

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
  slat: { label: "Slatted fence", color: "#8c6a4a", height: 1.5, thickness: 0.06 },
  glass: { label: "Glass railing", color: "#c9ced1", height: 1.1, thickness: 0.05 },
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

export const STRUCTURES: Record<StructureStyle, { label: string; color: string; width: number; length: number; height: number; base?: number; railing?: Railing; maxHeight: number }> = {
  balcony: { label: "Balcony", color: "#d9d6cf", width: 3, length: 1.5, height: 0.2, railing: "glass", maxHeight: 0.5 },
  stairs: { label: "Stairs", color: "#b08a62", width: 1, length: 3.2, height: 2.95, maxHeight: 6 },
  lift: { label: "Lift", color: "#c3c7c9", width: 1.6, length: 1.6, height: 2.7, maxHeight: 6 },
  steps: { label: "Front steps", color: "#bdb9b0", width: 2, length: 0.9, height: 0.45, maxHeight: 1.5 },
  ramp: { label: "Ramp", color: "#a7a59f", width: 3, length: 4, height: 0.5, maxHeight: 3 },
  slab: { label: "Canopy or raised floor", color: "#d9d6cf", width: 3, length: 2, height: 0.2, base: 2.6, maxHeight: 3 },
  column: { label: "Column", color: "#e4e0d8", width: 0.3, length: 0.3, height: 2.7, maxHeight: 30 },
  pergola: { label: "Pergola", color: "#8a6545", width: 4, length: 3, height: 2.4, maxHeight: 6 },
  block: { label: "Solid wall or block", color: "#e4e0d8", width: 0.3, length: 4, height: 3, maxHeight: 40 },
  screen: { label: "Slatted screen", color: "#6b5238", width: 2, length: 0.12, height: 2.6, maxHeight: 40 },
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
  { label: "Building parts", items: (Object.keys(STRUCTURES) as StructureStyle[]).map(style => ({ kind: "structure", name: STRUCTURES[style].label, style, color: STRUCTURES[style].color }) as const) },
  { label: "Plants and lights", items: (Object.keys(PROPS) as PropStyle[]).map(style => ({ kind: "prop", name: PROPS[style].label, style, color: PROPS[style].color }) as const) },
];
export type LibraryItem = (typeof OUTDOOR_LIBRARY)[number]["items"][number];

/** Places a new item just below the house on the plan. Stairs reach one `storey` up. */
export function createOutdoor(item: LibraryItem, id: string, house: Box, storey = STRUCTURES.stairs.height): OutdoorItem {
  const x = Math.round((house.left + house.right) / 2);
  const z = Math.ceil(house.bottom + 0.5);
  if (item.kind === "ground") return { ...item, id, x: x - item.width / 2, z };
  if (item.kind === "barrier") return { ...item, id, x1: x - 2, z1: z + 1, x2: x + 2, z2: z + 1, height: BARRIERS[item.style].height, gates: [] };
  if (item.kind === "structure") {
    const { width, length, height, base, railing } = STRUCTURES[item.style];
    return {
      ...item, id, width, length, turn: 0, x: x - width / 2, z: item.style === "balcony" ? house.bottom + 0.15 : z,
      height: item.style === "stairs" ? storey : height, ...(base !== undefined && { base }), ...(railing && { railing }),
    };
  }
  return { ...item, id, x, z: z + 1, height: PROPS[item.style].height };
}

/** Stands a library item outside with its middle at a point. */
export function createModel(item: FurnitureItem, id: string, { x, y }: Point): Model {
  const { name, type, color, width, depth, height, elevation, mount, modelUrl, modelRotationOffset, natural, originalColor } = item;
  const model: Model = { kind: "model", id, catalogId: item.id, name, type, color, width, depth, height, x, z: y, rotation: 0, elevation, mount, modelUrl, modelRotationOffset, natural, originalColor };
  // The database refuses empty fields
  return Object.fromEntries(Object.entries(model).filter(([, value]) => value !== undefined)) as unknown as Model;
}

const LEAFY = ["tree", "shrub", "flowers", "plant"];
/** Plants move in the wind. */
export const isLeafy = (item: Pick<Model, "type">) => LEAFY.includes(item.type);
/** Street lamps and garden lanterns come on after dark. */
export const isLamp = (item: Pick<Model, "name" | "type">) => /-lamp$|-light$/.test(item.type) || (["street", "outdoor-utility", "fence"].includes(item.type) && /\b(lamps?|lights?|lantern)\b/i.test(item.name));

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

/** Makes a model bigger or smaller without changing its shape. */
export function resizeModel(item: Model, height: number): Model {
  const scale = height / item.height;
  const size = (value: number) => Math.round(value * scale * 1000) / 1000;
  return { ...item, width: size(item.width), depth: size(item.depth), height };
}

export const barrierLength = ({ x1, z1, x2, z2 }: Barrier) => Math.hypot(x2 - x1, z2 - z1);

export function itemBox(item: OutdoorItem): Box {
  if (item.kind === "ground" || item.kind === "structure") return { left: item.x, top: item.z, right: item.x + item.width, bottom: item.z + item.length };
  if (item.kind === "model") {
    const { width, depth } = rotatedFootprint(item, item.rotation);
    return { left: item.x - width / 2, top: item.z - depth / 2, right: item.x + width / 2, bottom: item.z + depth / 2 };
  }
  if (item.kind === "prop") return { left: item.x - 0.6, top: item.z - 0.6, right: item.x + 0.6, bottom: item.z + 0.6 };
  return { left: Math.min(item.x1, item.x2), top: Math.min(item.z1, item.z2), right: Math.max(item.x1, item.x2), bottom: Math.max(item.z1, item.z2) };
}

export const joinBoxes = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map(b => b.left)), top: Math.min(...boxes.map(b => b.top)),
  right: Math.max(...boxes.map(b => b.right)), bottom: Math.max(...boxes.map(b => b.bottom)),
});

/** How far the turning handle is from a model's back. */
export const TURN_REACH = 0.5;

/** The handles shown on a selected item. */
export function gripsOf(item: OutdoorItem): { grip: Grip; x: number; y: number }[] {
  if (item.kind === "prop") return [];
  if (item.kind === "model") {
    const angle = ((item.rotation ?? 0) * Math.PI) / 180;
    const away = item.depth / 2 + TURN_REACH;
    return [{ grip: "turn", x: item.x + Math.sin(angle) * away, y: item.z - Math.cos(angle) * away }];
  }
  if (item.kind === "barrier") return [{ grip: "start", x: item.x1, y: item.z1 }, { grip: "end", x: item.x2, y: item.z2 }];
  const { left, top, right, bottom } = itemBox(item);
  return [{ grip: "nw", x: left, y: top }, { grip: "ne", x: right, y: top }, { grip: "se", x: right, y: bottom }, { grip: "sw", x: left, y: bottom }];
}

function isOn(item: OutdoorItem, point: Point, reach: number) {
  if (item.kind === "model") {
    const roomy = { width: Math.max(item.width, reach * 2), depth: Math.max(item.depth, reach * 2) };
    return isPointOnItem({ x: point.x - item.x, y: point.y - item.z }, roomy, item.rotation);
  }
  if (item.kind === "prop") return Math.hypot(point.x - item.x, point.y - item.z) < 0.6 + reach / 2;
  if (item.kind === "ground" || item.kind === "structure") return point.x >= item.x && point.x <= item.x + item.width && point.y >= item.z && point.y <= item.z + item.length;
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
  for (const kind of ["model", "prop", "barrier", "structure", "ground"]) {
    const item = [...items].reverse().find(candidate => candidate.kind === kind && isOn(candidate, point, reach));
    if (item) return { item, grip: "move" };
  }
  return null;
}

/** The corner or point that follows the pointer while an item is moved. */
export const anchorOf = (item: OutdoorItem): Point => (item.kind === "barrier" ? { x: item.x1, y: item.z1 } : { x: item.x, y: item.z });

const MIN_SIZE = 0.5;
const smallest = (item: OutdoorItem) => (item.kind === "structure" ? 0.1 : MIN_SIZE);

/** Moves an item, or one of its handles, to a point on the plan. */
export function dragOutdoor(item: OutdoorItem, grip: Grip, to: Point): OutdoorItem {
  if (item.kind === "prop") return { ...item, x: to.x, z: to.y };
  if (item.kind === "model") {
    if (grip !== "turn") return { ...item, x: to.x, z: to.y };
    const angle = (Math.atan2(to.y - item.z, to.x - item.x) * 180) / Math.PI + 90;
    return { ...item, rotation: ((Math.round(angle / 15) * 15) + 360) % 360 };
  }
  if (item.kind === "barrier") {
    if (grip === "move") return { ...item, x1: to.x, z1: to.y, x2: item.x2 + to.x - item.x1, z2: item.z2 + to.y - item.z1 };
    const next = grip === "start" ? { ...item, x1: to.x, z1: to.y } : { ...item, x2: to.x, z2: to.y };
    return barrierLength(next) < MIN_SIZE ? item : next;
  }
  if (grip === "move") return { ...item, x: to.x, z: to.y };
  const box = itemBox(item);
  if (grip === "nw" || grip === "sw") box.left = Math.min(to.x, box.right - smallest(item));
  else box.right = Math.max(to.x, box.left + smallest(item));
  if (grip === "nw" || grip === "ne") box.top = Math.min(to.y, box.bottom - smallest(item));
  else box.bottom = Math.max(to.y, box.top + smallest(item));
  return { ...item, x: box.left, z: box.top, width: box.right - box.left, length: box.bottom - box.top };
}

/** Turns an item a quarter turn around its middle. */
export function turnOutdoor(item: OutdoorItem): OutdoorItem {
  if (item.kind === "prop") return item;
  if (item.kind === "model") return { ...item, rotation: ((item.rotation ?? 0) + 90) % 360 };
  const box = itemBox(item);
  const x = (box.left + box.right) / 2;
  const z = (box.top + box.bottom) / 2;
  if (item.kind === "ground" || item.kind === "structure") {
    const turned = { x: x - item.length / 2, z: z - item.width / 2, width: item.length, length: item.width };
    return item.kind === "ground" ? { ...item, ...turned } : { ...item, ...turned, turn: (item.turn + 1) % 4 };
  }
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

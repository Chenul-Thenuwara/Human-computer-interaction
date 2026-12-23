import type { Design, FurnitureItem } from "./design-context";
import { levelName, levelOf } from "./levels";
import { isBuiltIn } from "./library";
import { barrierLength, isLamp, type BarrierStyle, type Model, type OutdoorItem, type PropStyle, type StructureStyle, type Surface } from "./outdoor";
import { floorArea } from "./shape";
import type { SiteContent } from "./site-content";

/**
 * Rough costs. Nothing here is for sale: a typical figure for each kind of thing is adjusted for its size,
 * so people get a feeling for what a room or a home would cost. All figures are in US dollars, and the
 * admin's exchange rate turns them into the site's currency.
 */

/** A mid-range price, and the usual size it is for (half the surface of the box around it, in m²) */
const PIECES: Record<string, [price: number, size: number]> = {
  sofa: [900, 4.57], armchair: [380, 2.29], "dining-chair": [110, 1.29], "office-chair": [180, 1.65], "bar-stool": [90, 1.15], stool: [60, 1.04], bench: [160, 1.41], ottoman: [130, 1.19],
  bed: [650, 8.84], headboard: [180, 1.74], nightstand: [120, 0.75], wardrobe: [600, 5.35], dresser: [350, 2.27], cabinet: [280, 1.42], bookcase: [180, 1.64], "tv-unit": [260, 1.51],
  "coffee-table": [180, 1.44], "side-table": [100, 0.78], "console-table": [200, 1.7], "dining-table": [500, 2.98], desk: [260, 2.25],
  rug: [180, 3.49], pillow: [25, 0.4], "wall-art": [60, 0.29], mirror: [110, 0.58], clock: [45, 0.33], vase: [35, 0.1], decor: [40, 0.24], statue: [200, 1.85], planter: [30, 0.14], plant: [35, 0.22],
  "ceiling-light": [160, 0.96], "wall-light": [70, 0.18], "floor-lamp": [120, 1.42], "table-lamp": [55, 0.39], fan: [140, 2.67],
  kitchen: [320, 1.77], appliance: [600, 1.04], tableware: [30, 0.14], food: [8, 0.05], bathroom: [350, 1.28], laundry: [120, 0.56], heating: [500, 1.17],
  tv: [600, 1.21], tech: [350, 0.48], office: [90, 0.26], music: [450, 0.82], games: [500, 3.24], gym: [120, 0.12], toys: [40, 0.29], clothes: [45, 0.18], workshop: [80, 0.39],
  window: [120, 5.58], "wall-panel": [150, 3.36], christmas: [150, 8.29],
  // Scenery, which has no place in a budget for a home
  pet: [0, 1], car: [0, 1], motorbike: [0, 1],
  tree: [250, 60.85], shrub: [45, 2.62], flowers: [35, 1.65], garden: [300, 3.36], grill: [350, 2.35], "garden-building": [2500, 7.96], play: [900, 14.33], fountain: [900, 8.61], rock: [80, 3.16],
  fence: [250, 5.84], street: [400, 1.71], bike: [350, 3.19], bin: [50, 1.15], "garden-tool": [45, 0.47], "outdoor-utility": [250, 1.43],
};
/** The usual names admins give their own categories */
const ALIASES: Record<string, string> = { chair: "dining-chair", table: "dining-table", "picture-frame": "wall-art", fireplace: "heating" };
const OTHER: [number, number] = [150, 1.5];

/** Per square metre of ground */
const GROUND: Record<Surface, number> = { grass: 10, paving: 60, brick: 70, cobble: 90, gravel: 20, concrete: 55, asphalt: 45, decking: 110, water: 700, soil: 15 };
/** Digging a lake isn't like building a pool: beyond this size, water is scenery */
const LARGEST_POOL = 120;
/** Per square metre of fence or wall */
const FENCES: Record<BarrierStyle, number> = { picket: 45, panel: 40, rail: 25, metal: 90, mesh: 20, wall: 110, brick: 140, slat: 60, glass: 220, hedge: 45 };
const GATE = 450;
const PLANTS: Record<PropStyle, number> = { tree: 250, conifer: 200, bush: 40, lamp: 180 };
/** Per square metre seen from above, except for parts that are counted whole */
const PARTS: Record<StructureStyle, { each?: number; area?: number }> = {
  stairs: { each: 3500 }, lift: { each: 35000 }, steps: { each: 500 }, column: { each: 400 },
  balcony: { area: 700 }, ramp: { area: 120 }, slab: { area: 300 }, pergola: { area: 180 }, block: { area: 400 }, screen: { area: 400 },
};
/** Building one square metre of home to an ordinary standard */
export const TYPICAL_BUILDING = 1000;

export interface Money { currency: string; /** How much of it one US dollar is worth */ rate: number; /** Building cost per square metre, in this currency */ building: number }

/** The admin's currency, once they have said what it is worth. Until then, everything is shown in US dollars. */
export function moneyOf({ currency, estimates }: Pick<SiteContent, "currency" | "estimates">): Money {
  const ready = !!currency && estimates.rate > 0;
  const rate = ready ? estimates.rate : 1;
  return { currency: ready ? currency : "US$", rate, building: (ready && estimates.building) || TYPICAL_BUILDING * rate };
}

/** Reads "129,000" or "LKR 129,000" as a number. */
export function priceAmount(price: string | undefined, currency: string): number | null {
  const plain = (price ?? "").trim();
  const bare = currency ? plain.split(currency).join("").trim() : plain;
  return /^\d[\d,\s]*(\.\d+)?$/.test(bare) ? Number(bare.replace(/[,\s]/g, "")) : null;
}

/** About what a piece costs: the admin's own figure if there is one, or a typical price for its kind and size. */
export function estimatePiece(item: Pick<FurnitureItem, "type" | "width" | "depth" | "height" | "price">, money: Money): number {
  const own = priceAmount(item.price, money.currency);
  if (own !== null) return own;
  const [price, usual] = PIECES[ALIASES[item.type] ?? item.type] ?? OTHER;
  const size = item.width * item.depth + item.width * item.height + item.depth * item.height;
  // A piece twice the size costs less than twice as much
  const scale = Math.min(3, Math.max(0.35, (size / usual) ** 0.7));
  return price * scale * money.rate;
}

/** Two digits are as exact as an estimate gets: 287,430 becomes 290,000. */
export function roundEstimate(amount: number): number {
  if (amount <= 0) return 0;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(amount)) - 1);
  return Math.round(amount / step) * step;
}

const figure = (amount: number) => (amount >= 1e6 ? `${(amount / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })} million` : amount.toLocaleString("en-US"));

export function formatEstimate(amount: number, { currency }: Money): string {
  return amount > 0 ? `About ${figure(roundEstimate(amount))} ${currency}` : "";
}

/** Prices differ a lot between shops, builders and places, so totals are shown as a range. */
export function formatRange(amount: number, { currency }: Money): string {
  if (amount <= 0) return `0 ${currency}`;
  const [low, high] = [figure(roundEstimate(amount * 0.75)), figure(roundEstimate(amount * 1.3))];
  const short = low.endsWith(" million") && high.endsWith(" million") ? low.replace(" million", "") : low;
  return `${short} – ${high} ${currency}`;
}

export interface ListRow {
  /** Matches the number on the printed plan */
  number: number;
  name: string;
  imageUrl?: string;
  size: { width: number; depth: number; height: number };
  color: string;
  count: number;
  rooms: string[];
  /** For all of them together */
  amount: number;
}

export interface HomeEstimate {
  rows: ListRow[];
  /** The row number of every placed item */
  numbers: Map<string, number>;
  furniture: number;
  garden: number;
  building: number;
  /** Floor area of every room, in m² */
  area: number;
  total: number;
}

const GARDEN = "Garden";
/** Scenery that makes the view look real, but isn't part of the home: cars, animals, bus stops */
const isScenery = (item: Model) => ["car", "motorbike", "pet"].includes(item.type) || (item.type === "street" && !isLamp(item));

/** Ground, fences, planting and building parts, in US dollars. Models are listed as pieces instead. */
function groundwork(item: OutdoorItem): number {
  if (item.kind === "ground") {
    const area = item.width * item.length;
    return item.surface === "water" && area > LARGEST_POOL ? 0 : area * GROUND[item.surface];
  }
  if (item.kind === "barrier") return barrierLength(item) * item.height * FENCES[item.style] + item.gates.length * GATE;
  if (item.kind === "prop") return PLANTS[item.style];
  if (item.kind === "structure") return PARTS[item.style].each ?? item.width * item.length * (PARTS[item.style].area ?? 0);
  return 0;
}

/** About what a design would cost to furnish, to lay out outside and to build, with equal pieces counted together. */
export function estimateHome(design: Pick<Design, "rooms" | "outdoor">, money: Money): HomeEstimate {
  const several = design.rooms.some(({ room }) => levelOf(room) > 0);
  const outdoor = design.outdoor ?? [];
  const placed: { item: FurnitureItem; place: string }[] = [
    ...design.rooms.flatMap(({ name, room, furniture }) => furniture.filter(item => item.position).map(item => ({ item, place: several ? `${name}, ${levelName(levelOf(room)).toLowerCase()}` : name }))),
    ...outdoor.flatMap(item => (item.kind === "model" && !isScenery(item) ? [{ item: item as unknown as FurnitureItem, place: GARDEN }] : [])),
  ];
  const rows = new Map<string, ListRow>();
  const numbers = new Map<string, number>();
  for (const { item, place } of placed) {
    const size = { width: item.width, depth: item.depth, height: item.height };
    const key = [item.catalogId ?? "", item.name, ...Object.values(size).map(value => value.toFixed(2)), item.color].join("|");
    let row = rows.get(key);
    if (!row) {
      row = { number: rows.size + 1, name: item.name, imageUrl: item.imageUrl, size, color: item.color, count: 0, rooms: [], amount: 0 };
      rows.set(key, row);
    }
    row.count++;
    row.amount += estimatePiece(isBuiltIn(item) ? { ...item, price: undefined } : item, money);
    if (!row.rooms.includes(place)) row.rooms.push(place);
    numbers.set(item.id, row.number);
  }
  const list = [...rows.values()];
  const area = design.rooms.reduce((sum, { room }) => sum + floorArea(room), 0);
  const furniture = list.reduce((sum, { amount }) => sum + amount, 0);
  const garden = outdoor.reduce((sum, item) => sum + groundwork(item), 0) * money.rate;
  const building = area * money.building;
  return { rows: list, numbers, furniture, garden, building, area, total: furniture + garden + building };
}

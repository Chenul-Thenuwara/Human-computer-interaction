import { availability } from "./catalog";
import type { Design, FurnitureItem } from "./design-context";
import { levelName, levelOf } from "./levels";
import { isBuiltIn } from "./library";
import { isLamp, type Model } from "./outdoor";

export interface ListRow {
  /** Matches the number on the printed plan */
  number: number;
  name: string;
  imageUrl?: string;
  size: { width: number; depth: number; height: number };
  color: string;
  count: number;
  rooms: string[];
  /** As written by the shop; empty for pieces the shop doesn't sell */
  price: string;
  /** Price for all of them, when it can be worked out */
  amount: number | null;
  stock: "available" | "out-of-stock" | "removed" | "not-sold";
}

export interface ShoppingList {
  rows: ListRow[];
  total: number;
  /** How many pieces the total leaves out */
  unpriced: number;
  /** The row number of every placed item */
  numbers: Map<string, number>;
}

/** Reads "129,000" or "LKR 129,000" as a number. Prices in another currency can't be added up. */
export function priceAmount(price: string | undefined, currency: string): number | null {
  const plain = (price ?? "").trim();
  const bare = currency ? plain.split(currency).join("").trim() : plain;
  return /^\d[\d,\s]*(\.\d+)?$/.test(bare) ? Number(bare.replace(/[,\s]/g, "")) : null;
}

const GARDEN = "Garden";
/** Scenery that makes the view look real, but isn't part of the home: cars, animals, bus stops */
const isScenery = (item: Model) => ["car", "motorbike", "pet"].includes(item.type) || (item.type === "street" && !isLamp(item));

/** Everything placed in a design, with equal pieces counted together. Prices and stock come from the shop as it is now. */
export function shoppingList(design: Pick<Design, "rooms" | "outdoor">, catalog: FurnitureItem[], currency: string): ShoppingList {
  const several = design.rooms.some(({ room }) => levelOf(room) > 0);
  const placed: { item: FurnitureItem; place: string }[] = [
    ...design.rooms.flatMap(({ name, room, furniture }) => furniture.filter(item => item.position).map(item => ({ item, place: several ? `${name}, ${levelName(levelOf(room)).toLowerCase()}` : name }))),
    ...(design.outdoor ?? []).flatMap(item => (item.kind === "model" && !isScenery(item) ? [{ item: item as unknown as FurnitureItem, place: GARDEN }] : [])),
  ];
  const rows = new Map<string, ListRow>();
  const numbers = new Map<string, number>();
  for (const { item, place } of placed) {
    const size = { width: item.width, depth: item.depth, height: item.height };
    const key = [item.catalogId ?? "", item.name, ...Object.values(size).map(value => value.toFixed(2)), item.color].join("|");
    let row = rows.get(key);
    if (!row) {
      const sold = !isBuiltIn(item) && item.catalogId ? catalog.find(other => other.id === item.catalogId) : undefined;
      const price = isBuiltIn(item) ? "" : (sold?.price ?? item.price ?? "").trim();
      row = { number: rows.size + 1, name: item.name, imageUrl: item.imageUrl, size, color: item.color, count: 0, rooms: [], price, amount: null, stock: isBuiltIn(item) ? "not-sold" : availability(item, catalog) };
      rows.set(key, row);
    }
    row.count++;
    if (!row.rooms.includes(place)) row.rooms.push(place);
    numbers.set(item.id, row.number);
  }
  const list = [...rows.values()].map(row => {
    const each = priceAmount(row.price, currency);
    return { ...row, amount: each === null ? null : each * row.count };
  });
  return {
    rows: list, numbers,
    total: list.reduce((sum, { amount }) => sum + (amount ?? 0), 0),
    unpriced: list.reduce((sum, { amount, count }) => sum + (amount === null ? count : 0), 0),
  };
}

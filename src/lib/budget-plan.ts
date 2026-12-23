import { fitToBudget } from "./budget-fit";
import { toPlacedItem } from "./catalog";
import type { FurnitureItem, RoomData } from "./design-context";
import { estimatePiece, type Money } from "./estimate";
import { clampToRoom, isPointOnItem } from "./geometry";
import { surfaceHeight } from "./placement";
import { rankSimilar } from "./similar";

export interface Saving {
  from: FurnitureItem;
  to: FurnitureItem;
  /** Every placed piece it replaces */
  ids: string[];
  /** For all of them together */
  saves: number;
}
export type BudgetPlan = { savings: Saving[]; total: number } | { savings: null; /** The least the same rooms could cost */ total: number };

/** Every change is a loss, however alike the pieces are, so nothing is swapped without need. */
const CHANGE = 0.2;

/** The fewest and least visible swaps that bring the furniture within a budget. `outside` is what garden pieces cost, which stay. */
export function planForBudget(rooms: RoomData[], catalog: FurnitureItem[], money: Money, budget: number, outside = 0): BudgetPlan {
  const kinds = new Map<string, FurnitureItem[]>();
  rooms.flatMap(({ furniture }) => furniture).filter(item => item.position).forEach(item => {
    const key = [item.catalogId ?? item.name, item.width, item.depth, item.height].join("|");
    kinds.set(key, [...(kinds.get(key) ?? []), item]);
  });
  const rows = [...kinds.values()].map(items => {
    const [item] = items, now = estimatePiece(item, money);
    const cheaper = rankSimilar(item, catalog)
      .filter(({ item: other }) => (other.mount ?? "floor") === (item.mount ?? "floor") && other.width <= item.width * 1.15 && other.depth <= item.depth * 1.15 && estimatePiece(other, money) < now * 0.97)
      .slice(0, 40);
    return { items, now, choices: [{ item, cost: now * items.length, loss: 0 }, ...cheaper.map(({ item: other, distance }) => ({ item: other, cost: estimatePiece(other, money) * items.length, loss: (CHANGE + Math.max(0, distance)) * items.length }))] };
  });
  const picked = fitToBudget(rows.map(({ choices }) => choices), budget - outside);
  if (!picked) return { savings: null, total: outside + rows.reduce((sum, { choices }) => sum + Math.min(...choices.map(({ cost }) => cost)), 0) };
  const savings = rows.flatMap(({ items, now, choices }, i) => (picked[i] ? [{ from: items[0], to: choices[picked[i]].item, ids: items.map(({ id }) => id), saves: now * items.length - choices[picked[i]].cost }] : []));
  return { savings: savings.sort((a, b) => b.saves - a.saves), total: outside + rows.reduce((sum, { choices }, i) => sum + choices[picked[i]].cost, 0) };
}

/** Puts another piece where one stands, facing the same way. */
export function replaceItem(current: FurnitureItem, replacement: FurnitureItem, room: RoomData["room"]): FurnitureItem {
  const swapped = { ...toPlacedItem(replacement, current.id, { x: 0, y: 0 }), rotation: current.rotation ?? 0 };
  if (current.elevation && swapped.mount !== "ceiling") swapped.elevation = current.elevation;
  swapped.position = clampToRoom(current.position ?? { x: 1, y: 1 }, swapped, room);
  return swapped;
}

/** Makes the swaps. What stands on a table is put down on the new one. */
export function applySavings(rooms: RoomData[], savings: Saving[]): RoomData[] {
  const by = new Map(savings.flatMap(({ ids, to }) => ids.map(id => [id, to] as const)));
  return rooms.map(data => {
    if (!data.furniture.some(({ id }) => by.has(id))) return data;
    const furniture = data.furniture.map(item => { const to = by.get(item.id); return to ? replaceItem(item, to, data.room) : item; });
    return { ...data, furniture: resettle(furniture, data.furniture) };
  });
}

/** After pieces were swapped, whatever stood on them stands on the new ones: not in the air, and not inside. */
export function resettle(furniture: FurnitureItem[], before: FurnitureItem[]): FurnitureItem[] {
  return furniture.map(item => {
    if (item.mount !== "top" || !item.position) return item;
    const over = (support: FurnitureItem) => !!support.position && support.id !== item.id && isPointOnItem({ x: item.position!.x - support.position.x, y: item.position!.y - support.position.y }, support, support.rotation);
    const under = before.find(support => over(support) && Math.abs((surfaceHeight(support) ?? -1) - (item.elevation ?? 0)) < 0.02);
    const now = under && furniture.find(({ id }) => id === under.id);
    if (!now) return item;
    return { ...item, elevation: surfaceHeight(now) ?? 0, position: over(now) ? item.position : { ...now.position! } };
  });
}

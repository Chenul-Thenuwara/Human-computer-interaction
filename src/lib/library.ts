import type { FurnitureItem } from "./design-context";
import type { Category } from "./site-content";

/** Where an item belongs: standing on the floor, on top of other furniture, on a wall or on the ceiling. */
export type Mount = "floor" | "top" | "wall" | "ceiling";

/** Categories marked `outside` are offered first in the garden. */
export type LibraryCategory = Category & { outside?: boolean };

/** One row of public/library/catalog.json, kept short because there are thousands. `source` is where it came from: Amazon, Poly Haven, made for this app, or Objaverse. */
export type LibraryRow = [
  id: string, name: string, type: string, width: number, height: number, depth: number, color: string, mount: Mount,
  source: "a" | "h" | "p" | "o", elevation?: number,
];
export interface LibraryFile { categories: LibraryCategory[]; items: LibraryRow[] }
export interface BuiltInLibrary { categories: LibraryCategory[]; items: FurnitureItem[] }

export const BUILT_IN = "library:";
/** Middle of a picture, mirror or wall lamp above the floor, in metres. */
const EYE_LEVEL = 1.55;

export const isBuiltIn = (item: Pick<FurnitureItem, "id" | "catalogId">) => (item.catalogId ?? item.id).startsWith(BUILT_IN);

export function fromLibrary([id, name, type, width, height, depth, color, mount, , elevation]: LibraryRow): FurnitureItem {
  return {
    id: BUILT_IN + id, name, type, width, height, depth, mount,
    color: `#${color}`,
    originalColor: `#${color}`,
    natural: true,
    ...(mount === "wall" && { elevation: elevation ?? Math.max(0.1, Math.round((EYE_LEVEL - height / 2) * 100) / 100) }),
    imageUrl: `/library/thumbs/${id}.webp`,
    modelUrl: `/library/models/${id}.glb`,
  };
}

let pending: Promise<BuiltInLibrary> | null = null;

/** The models that come with the app. Loaded once, the first time they are needed. */
export function loadLibrary(): Promise<BuiltInLibrary> {
  pending ??= fetch("/library/catalog.json")
    .then(response => {
      if (!response.ok) throw new Error(`Library request failed: ${response.status}`);
      return response.json() as Promise<LibraryFile>;
    })
    .then(({ categories, items }) => ({ categories, items: items.map(fromLibrary) }))
    .catch(error => { pending = null; throw error; });
  return pending;
}

/** Models whose picture is the same as another one's. They stay in the library because designs may use them. */
const LOOKALIKES = new Set(["B07YPXCY4Q", "B0814T7XJT", "B075QDMWTL", "B075QLD8F2", "B08554ZRTS", "B089LBPXQF", "B017DOS5C0"].map(id => BUILT_IN + id));

export const GROUPS = { store: "Our picks", furniture: "Furniture", ornaments: "Ornaments", lighting: "Lighting", garden: "Garden", other: "Everything else" } as const;
export type Group = keyof typeof GROUPS;

const TYPES: Record<Exclude<Group, "store" | "garden" | "other">, string[]> = {
  furniture: [
    "sofa", "armchair", "dining-chair", "office-chair", "bar-stool", "stool", "bench", "ottoman", "bed", "headboard", "nightstand", "wardrobe", "dresser", "cabinet",
    "bookcase", "tv-unit", "coffee-table", "side-table", "console-table", "dining-table", "desk",
  ],
  ornaments: ["vase", "decor", "statue", "clock", "mirror", "wall-art", "wall-panel", "plant", "planter", "pillow", "rug", "tableware", "window", "christmas"],
  lighting: ["ceiling-light", "wall-light", "floor-lamp", "table-lamp"],
};

/** Which part of the public collection an item is shown in. */
export function groupOf(item: Pick<FurnitureItem, "id" | "type">, outside: Set<string>): Group {
  if (!isBuiltIn(item)) return "store";
  const found = (Object.keys(TYPES) as (keyof typeof TYPES)[]).find(group => TYPES[group].includes(item.type));
  return found ?? (outside.has(item.type) ? "garden" : "other");
}

/** The built-in items in an order worth browsing: one of each kind in turn, and no picture twice. */
export function forBrowsing(items: FurnitureItem[]): FurnitureItem[] {
  const kinds = new Map<string, FurnitureItem[]>();
  const order = [...TYPES.furniture, ...TYPES.ornaments, ...TYPES.lighting];
  const rank = ({ type }: FurnitureItem) => (order.includes(type) ? order.indexOf(type) : order.length);
  [...items].sort((a, b) => rank(a) - rank(b)).forEach(item => {
    if (!LOOKALIKES.has(item.id)) kinds.set(item.type, [...(kinds.get(item.type) ?? []), item]);
  });
  const rows = Math.max(0, ...[...kinds.values()].map(list => list.length));
  return Array.from({ length: rows }, (_, i) => [...kinds.values()].flatMap(list => list[i] ?? [])).flat();
}

/** Items whose name or category contains every word typed. */
export function searchItems(items: FurnitureItem[], query: string, labelOf: (type: string) => string): FurnitureItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter(item => {
    const text = `${item.name} ${labelOf(item.type)}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

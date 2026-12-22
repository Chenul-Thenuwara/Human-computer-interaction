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

const PREFIX = "library:";
/** Middle of a picture, mirror or wall lamp above the floor, in metres. */
const EYE_LEVEL = 1.55;

export const isBuiltIn = (item: Pick<FurnitureItem, "id" | "catalogId">) => (item.catalogId ?? item.id).startsWith(PREFIX);

export function fromLibrary([id, name, type, width, height, depth, color, mount, , elevation]: LibraryRow): FurnitureItem {
  return {
    id: PREFIX + id, name, type, width, height, depth, mount,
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

/** Items whose name or category contains every word typed. */
export function searchItems(items: FurnitureItem[], query: string, labelOf: (type: string) => string): FurnitureItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter(item => {
    const text = `${item.name} ${labelOf(item.type)}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

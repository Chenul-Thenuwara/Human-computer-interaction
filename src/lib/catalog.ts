import type { FurnitureItem } from "./design-context";
import { isBuiltIn } from "./library";
import type { Category } from "./site-content";

/** Falls back to a readable form of the ID when an admin hasn't named the category. */
export const categoryLabel = (type: string, categories: Category[]) => {
  const plain = type.replace(/-/g, " ");
  return categories.find(category => category.id === type)?.label ?? plain.charAt(0).toUpperCase() + plain.slice(1);
};

/** Categories that have items, in the admin's order, with how many each holds. */
export function categoriesIn(items: Pick<FurnitureItem, "type">[], categories: Category[]) {
  const counts = new Map<string, number>();
  items.forEach(({ type }) => counts.set(type, (counts.get(type) ?? 0) + 1));
  const rank = (type: string) => {
    const index = categories.findIndex(category => category.id === type);
    return index === -1 ? categories.length : index;
  };
  return [...counts]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([type, count]) => ({ type, label: categoryLabel(type, categories), count }));
}

/** Items saved before stock tracking existed count as in stock. */
export const isInStock = (item: Pick<FurnitureItem, "inStock">) => item.inStock !== false;

/** Copies a catalogue item for use in a room. Stock is always looked up live, so it isn't copied. */
export function toPlacedItem(item: FurnitureItem, id: string, position: { x: number; y: number }): FurnitureItem {
  const placed = { ...item, id, catalogId: item.id, position, rotation: 0 };
  delete placed.inStock;
  return placed;
}

/** Whether a placed item can still be bought. */
export function availability(item: FurnitureItem, catalog: FurnitureItem[]): "available" | "out-of-stock" | "removed" {
  if (isBuiltIn(item)) return "available";
  const match = item.catalogId
    ? catalog.find(c => c.id === item.catalogId)
    // Designs saved before catalogId existed can only be matched by name
    : catalog.find(c => c.name === item.name && c.type === item.type);
  if (!match) return item.catalogId && catalog.length > 0 ? "removed" : "available";
  return isInStock(match) ? "available" : "out-of-stock";
}

/** In-stock items of the same type, closest in size first. */
export function findAlternatives(item: FurnitureItem, catalog: FurnitureItem[], limit = 3): FurnitureItem[] {
  const ownId = item.catalogId ?? item.id;
  const difference = (other: FurnitureItem) =>
    Math.abs(other.width - item.width) + Math.abs(other.depth - item.depth) + Math.abs(other.height - item.height);
  return catalog
    .filter(other => other.type === item.type && other.id !== ownId && other.name !== item.name && isInStock(other))
    .sort((a, b) => difference(a) - difference(b))
    .slice(0, limit);
}

const MB = 1024 * 1024;
// Keep in step with storage.rules
const UPLOAD_LIMITS = { image: 5, glb: 20 };

/** Explains why a file can't be uploaded, or returns null when it is fine. */
export function uploadProblem(file: { name: string; size: number; type: string }, kind: "image" | "glb"): string | null {
  if (kind === "glb" && !file.name.toLowerCase().endsWith(".glb")) return "The 3D model must be a .glb file.";
  if (kind === "image" && !file.type.startsWith("image/")) return "The preview must be an image file.";
  if (file.size === 0) return "This file is empty.";
  const limit = UPLOAD_LIMITS[kind];
  if (file.size <= limit * MB) return null;
  const size = (file.size / MB).toFixed(1);
  return kind === "glb"
    ? `This model is ${size} MB. The limit is ${limit} MB, because large models make the 3D view slow. Compress it and try again.`
    : `This image is ${size} MB. The limit is ${limit} MB.`;
}

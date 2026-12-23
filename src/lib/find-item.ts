import { doc, getDoc } from "firebase/firestore";
import type { FurnitureItem } from "./design-context";
import { db } from "./firebase";
import { BUILT_IN, isBuiltIn, loadLibrary } from "./library";

/** A piece's address: built-in pieces leave out their prefix. */
export const pieceAddress = (item: Pick<FurnitureItem, "id">) => `/gallery/${encodeURIComponent(item.id.replace(BUILT_IN, ""))}`;

/** Finds a piece by what its address ends with, in the built-in library or among the admin's own. */
export async function findItem(id: string): Promise<{ item: FurnitureItem; outside: boolean } | null> {
  const library = await loadLibrary().catch(error => { console.error("Error loading the built-in library:", error); return null; });
  const isOutside = (type: string) => !!library?.categories.find(category => category.id === type)?.outside;
  const builtIn = library?.items.find(item => item.id === BUILT_IN + id);
  if (builtIn) return { item: builtIn, outside: isOutside(builtIn.type) };
  const found = await getDoc(doc(db, "furniture", id));
  const item = found.exists() ? { ...(found.data() as FurnitureItem), id: found.id } : null;
  return item && !item.hidden && !isBuiltIn(item) ? { item, outside: isOutside(item.type) } : null;
}

import { addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import type { Design } from "./design-context";
import { db } from "./firebase";
import { DesignTooBigError, MAX_STORED_SIZE, storedSize, toFirestoreData } from "./firestore-data";

export type VersionContent = Pick<Design, "rooms" | "roof" | "outdoor" | "cover">;
/** How a design looked at some moment. */
export interface Version extends VersionContent {
  id: string;
  name: string;
  savedAt: string;
  /** Kept by the app itself, and the first to go when there are many */
  auto?: boolean;
  /** The customer can look at it as another option */
  shown?: boolean;
}

export const MAX_VERSIONS = 30;
const all = (designId: string) => collection(db, "designs", designId, "versions");
const newest = (list: Version[]) => list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
const read = (found: { docs: { id: string; data: () => object }[] }) => newest(found.docs.map(entry => ({ ...(entry.data() as Version), id: entry.id })));

export const fetchVersions = async (designId: string) => read(await getDocs(all(designId)));
/** The ones the designer offers. Customers can't ask for the others. */
export const fetchOptions = async (designId: string) => read(await getDocs(query(all(designId), where("shown", "==", true)))).reverse();

export const contentOf = ({ rooms, roof, outdoor, cover }: VersionContent): VersionContent => ({ rooms, roof, outdoor, cover });

/** Which versions have to go before another one fits: the oldest that the app kept by itself. */
export const surplus = (versions: Version[]) => newest(versions.filter(({ auto, shown }) => auto && !shown)).slice(Math.max(0, MAX_VERSIONS - 1 - versions.filter(({ auto, shown }) => !auto || shown).length));

export async function keepVersion(design: Design, name: string, auto = false): Promise<Version> {
  const version = toFirestoreData({ ...contentOf(design), name: name.trim().slice(0, 60), savedAt: new Date().toISOString(), ...(auto && { auto }) });
  if (storedSize(version) > MAX_STORED_SIZE) throw new DesignTooBigError();
  const before = await fetchVersions(design.id);
  const added = await addDoc(all(design.id), version);
  await Promise.all(surplus(before).map(({ id }) => deleteDoc(doc(all(design.id), id)))).catch(error => console.warn("Could not clear old versions:", error));
  return { ...version, id: added.id };
}

export const showVersion = (designId: string, id: string, shown: boolean) => updateDoc(doc(all(designId), id), { shown });
export const removeVersion = (designId: string, id: string) => deleteDoc(doc(all(designId), id));

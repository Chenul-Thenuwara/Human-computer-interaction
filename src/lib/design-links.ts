import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import type { Design } from "./design-context";
import { db } from "./firebase";
import { publicRooms, toShowcaseData, type ShowcaseEntry } from "./showcase-data";

/**
 * A private link is a public copy of a design under an address nobody can guess.
 * The rules let anyone open one they know, and let nobody list them.
 */
const LINKS = "design_links";

export const linkAddress = (linkId: string) => `${window.location.origin}/shared/${linkId}`;

/** The links of one design. Projects that haven't published the rules for links yet simply have none. */
export async function findLinks(designId: string, uid: string) {
  try {
    return (await getDocs(query(collection(db, LINKS), where("ownerId", "==", uid), where("designId", "==", designId)))).docs;
  } catch (error) {
    if ((error as { code?: string }).code === "permission-denied") return [];
    throw error;
  }
}

/** Makes the link, or puts the latest design behind an existing one. Returns its ID. */
export async function saveLink(design: Design, uid: string, designerName: string, linkId?: string) {
  const data = { ...toShowcaseData(design, design.name || "Untitled Design", designerName), designId: design.id, ownerId: uid };
  if (!linkId) return (await addDoc(collection(db, LINKS), data)).id;
  await setDoc(doc(db, LINKS, linkId), data);
  return linkId;
}

export const removeLink = (linkId: string) => deleteDoc(doc(db, LINKS, linkId));

export async function openLink(linkId: string): Promise<ShowcaseEntry | null> {
  const snapshot = await getDoc(doc(db, LINKS, linkId));
  if (!snapshot.exists()) return null;
  const entry = snapshot.data() as Omit<ShowcaseEntry, "id">;
  return { ...entry, id: snapshot.id, rooms: publicRooms(entry.rooms) };
}

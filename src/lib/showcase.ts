import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, orderBy, query, setDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Design } from "./design-context";
import { findLinks } from "./design-links";
import { newStatus } from "./requests";
import { publicRooms, toShowcaseData, type ShowcaseEntry } from "./showcase-data";

const toEntry = (id: string, data: object): ShowcaseEntry => {
  const entry = data as Omit<ShowcaseEntry, "id">;
  return { ...entry, id, rooms: publicRooms(entry.rooms) };
};

export async function fetchShowcase(): Promise<ShowcaseEntry[]> {
  const snapshot = await getDocs(query(collection(db, "showcase"), orderBy("sharedAt", "desc"), limit(48)));
  return snapshot.docs.map(d => toEntry(d.id, d.data()));
}

/** What one designer shared, newest first */
export async function fetchShowcaseOf(designerId: string): Promise<ShowcaseEntry[]> {
  const snapshot = await getDocs(query(collection(db, "showcase"), where("designerId", "==", designerId), limit(60)));
  return snapshot.docs.map(d => toEntry(d.id, d.data())).sort((a, b) => b.sharedAt.localeCompare(a.sharedAt));
}

export async function fetchShowcaseEntry(id: string): Promise<ShowcaseEntry | null> {
  const snapshot = await getDoc(doc(db, "showcase", id));
  return snapshot.exists() ? toEntry(snapshot.id, snapshot.data()) : null;
}

export async function isShowcased(designId: string) {
  return (await getDoc(doc(db, "showcase", designId))).exists();
}

/** Publishes a public copy of the design, replacing any earlier copy. */
export const shareDesign = (design: Design, title: string, designerName: string, uid: string) =>
  setDoc(doc(db, "showcase", design.id), { ...toShowcaseData(design, title, designerName), designerId: uid });

export const unshareDesign = (designId: string) => deleteDoc(doc(db, "showcase", designId));

/** Deletes a design with its public copy and private link, and reopens any client request it answered. */
export async function deleteDesign(designId: string, uid: string) {
  const requests = await getDocs(query(
    collection(db, "design_requests"),
    where("designerId", "==", uid),
    where("designId", "==", designId),
  ));
  const [links, versions] = await Promise.all([findLinks(designId, uid), getDocs(collection(db, "designs", designId, "versions"))]);
  const batch = writeBatch(db);
  versions.forEach(version => batch.delete(version.ref));
  links.forEach(link => batch.delete(link.ref));
  requests.forEach(request => batch.update(request.ref, {
    // Cancelled requests stay closed
    ...(request.data().status !== "cancelled" && newStatus("in_progress")),
    designId: deleteField(),
  }));
  batch.delete(doc(db, "showcase", designId));
  batch.delete(doc(db, "designs", designId));
  await batch.commit();
}

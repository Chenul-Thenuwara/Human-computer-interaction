import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from "firebase/firestore";
import type { Design, FurnitureItem, Room, RoomData } from "./design-context";
import { db } from "./firebase";
import { toFirestoreData } from "./firestore-data";
import { clampToRoom } from "./geometry";
import { newDesign } from "./new-design";

/** Furniture that belongs together, with the size of the room it was arranged in. */
export interface RoomSet {
  id: string;
  name: string;
  width: number;
  length: number;
  furniture: FurnitureItem[];
}
/** A furnished room that comes with the app. */
export interface Starter { id: string; name: string; room: Room; furniture: FurnitureItem[] }

export const starterImage = (id: string) => `/library/starters/${id}.webp`;

let pending: Promise<Starter[]> | null = null;
export function loadStarters(): Promise<Starter[]> {
  pending ??= fetch("/library/starters.json").then(response => {
    if (!response.ok) throw new Error(`Starters request failed: ${response.status}`);
    return response.json() as Promise<Starter[]>;
  }).catch(error => { pending = null; throw error; });
  return pending;
}

const fresh = (item: FurnitureItem) => ({ ...item, id: crypto.randomUUID() });
export const starterSet = ({ id, name, room, furniture }: Starter): RoomSet => ({ id, name, width: room.width, length: room.length, furniture });

/** A new design with only this room in it. */
export function starterDesign({ name, room, furniture }: Starter): Design {
  const data: RoomData = { id: crypto.randomUUID(), name, room: { ...room, features: room.features?.map(feature => ({ ...feature, id: crypto.randomUUID() })) }, furniture: furniture.map(fresh) };
  return newDesign({ name, rooms: [data] });
}

/**
 * Where something goes along one side of a bigger or smaller room.
 * What stood near a wall keeps its distance to that wall, and what stood in the middle stays in the middle.
 */
export function refit(at: number, from: number, to: number): number {
  if (from <= 0) return to / 2;
  const share = at / from;
  if (share < 1 / 3) return Math.min(at, to / 2);
  return share > 2 / 3 ? Math.max(to - (from - at), to / 2) : share * to;
}

/** The furniture of a set, arranged for this room. */
export const fitSet = ({ width, length, furniture }: Pick<RoomSet, "width" | "length" | "furniture">, room: Room): FurnitureItem[] =>
  furniture.map(item => {
    const at = item.position ?? { x: width / 2, y: length / 2 };
    return { ...fresh(item), position: clampToRoom({ x: refit(at.x, width, room.width), y: refit(at.y, length, room.length) }, item, room) };
  });

export async function fetchRoomSets(uid: string): Promise<RoomSet[]> {
  const found = await getDocs(query(collection(db, "room_sets"), where("userId", "==", uid)));
  return found.docs.map(entry => ({ ...(entry.data() as Omit<RoomSet, "id">), id: entry.id })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveRoomSet(uid: string, name: string, { room, furniture }: Pick<RoomData, "room" | "furniture">): Promise<RoomSet> {
  const set = toFirestoreData({ name: name.trim().slice(0, 40), width: room.width, length: room.length, furniture });
  const added = await addDoc(collection(db, "room_sets"), { ...set, userId: uid, createdAt: new Date().toISOString() });
  return { ...set, id: added.id };
}

export const removeRoomSet = (id: string) => deleteDoc(doc(db, "room_sets", id));

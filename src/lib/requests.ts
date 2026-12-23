import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import type { DesignRequest, MessageAbout, RequestStatus } from "@/types/design";
import type { Design, RoomData } from "./design-context";
import { db } from "./firebase";
import { toFirestoreData } from "./firestore-data";
import { levelName, levelOf } from "./levels";
import { tellOther } from "./request-news";

export const MAX_PHOTOS = 6;
/** Suggestions only. Customers can write their own. */
export const STYLES = ["Modern", "Scandinavian", "Classic", "Rustic", "Industrial", "Coastal", "Japandi", "Colourful"];

/** What a customer fills in */
export type RequestWishes = Pick<DesignRequest, "customerName" | "specialNotes" | "rooms" | "roof" | "outdoor" | "budget" | "neededBy" | "style" | "photos">;

const IN: Record<"sent" | "closed", RequestStatus[]> = { sent: ["completed", "approved"], closed: ["declined", "cancelled"] };
/** The customer has a finished design */
export const isSent = ({ status }: Pick<DesignRequest, "status">) => IN.sent.includes(status);
/** Nobody works on it any more */
export const isClosed = ({ status }: Pick<DesignRequest, "status">) => IN.closed.includes(status);
/** The designer still has something to do */
export const isOpen = (request: Pick<DesignRequest, "status">) => !isSent(request) && !isClosed(request);
export const canCancel = isOpen;

/** Only the customer can ask for changes, and only once there is a finished design to change. */
export const canAskForChanges = (request: DesignRequest, uid: string) => request.userId === uid && isSent(request);

/** The same state is news to one person and waiting to the other. */
export function statusLabel(status: RequestStatus, designer: boolean): string {
  switch (status) {
    case "in_progress": return "Being designed";
    case "changes": return "Changes asked for";
    case "completed": return designer ? "Sent to the customer" : "Ready";
    case "approved": return designer ? "The customer loves it" : "You love it";
    case "declined": return designer ? "You declined" : "Declined";
    case "cancelled": return "Cancelled";
    default: return designer ? "New" : "Waiting for the designer";
  }
}

/** The rooms of a request, including those from before a request could have several. */
export const requestRooms = ({ rooms, room }: Pick<DesignRequest, "rooms" | "room">): RoomData[] =>
  rooms?.length ? rooms : room ? [{ id: "default", name: "Main Room", room, furniture: [] }] : [];

/** A day as YYYY-MM-DD, in the person's own time zone */
export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const isDay = (value: string | undefined): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
const dayDate = (day: string) => new Date(`${day}T12:00:00`);
export const formatDay = (day: string) => dayDate(day).toLocaleDateString(undefined, { dateStyle: "medium" });
/** Days from today: negative when it has passed */
export const daysUntil = (day: string, today = new Date()) => Math.round((dayDate(day).getTime() - dayDate(dayKey(today)).getTime()) / 86_400_000);

/** The day work has to be done: what the designer promised, or else what the customer asked for. */
export const deadline = ({ dueDate, neededBy }: Pick<DesignRequest, "dueDate" | "neededBy">) => [dueDate, neededBy].find(isDay);

/** How pressing an open request is, in words. Nothing while there is time. */
export function urgency(request: DesignRequest, today = new Date()): string | null {
  const day = deadline(request);
  if (!day || !isOpen(request)) return null;
  const left = daysUntil(day, today);
  if (left < 0) return left === -1 ? "1 day late" : `${-left} days late`;
  return left === 0 ? "Due today" : left === 1 ? "Due tomorrow" : left <= 7 ? `Due in ${left} days` : null;
}

/** The nearest deadline first. Without one, people waiting for changes come first, and then whoever has waited longest. */
export function byUrgency(a: DesignRequest, b: DesignRequest): number {
  const [dayA, dayB] = [deadline(a) ?? "9999", deadline(b) ?? "9999"];
  return dayA.localeCompare(dayB) || Number(b.status === "changes") - Number(a.status === "changes") || a.createdAt.localeCompare(b.createdAt);
}

/** Everything in a design a message can be about, by room. Pieces with the same name are numbered. */
export function pinChoices({ rooms }: Pick<Design, "rooms">): { room: string; choices: MessageAbout[] }[] {
  const several = rooms.some(({ room }) => levelOf(room) > 0);
  return rooms.map(({ id: roomId, name, room, furniture }) => {
    const place = several ? `${name}, ${levelName(levelOf(room)).toLowerCase()}` : name;
    const total = new Map<string, number>(), seen = new Map<string, number>();
    for (const item of furniture) total.set(item.name, (total.get(item.name) ?? 0) + 1);
    return {
      room: place,
      choices: [{ roomId, label: place }, ...furniture.map(item => {
        const count = (seen.get(item.name) ?? 0) + 1;
        seen.set(item.name, count);
        const label = (total.get(item.name) ?? 0) > 1 ? `${item.name} ${count}` : item.name;
        return { roomId, itemId: item.id, label: `${label} (${place})`.slice(0, 160) };
      })],
    };
  });
}

/** Whether a room came with the customer's request, so the designer shouldn't remove it. */
export const isCustomersRoom = ({ isLocked, customerRooms }: Pick<Design, "isLocked" | "customerRooms">, roomId: string) =>
  !!isLocked && (customerRooms ? customerRooms.includes(roomId) : true);

const at = (id: string) => doc(db, "design_requests", id);
const now = () => new Date().toISOString();
/** A new status, with the time of the change */
export const newStatus = (status: RequestStatus, at = now()) => ({ status, statusAt: at, updatedAt: at });

export async function createRequest(uid: string, designerId: string, wishes: RequestWishes) {
  const created = now();
  const added = await addDoc(collection(db, "design_requests"), toFirestoreData({ ...wishes, userId: uid, designerId, status: "pending" as const, createdAt: created, updatedAt: created }));
  void tellOther(added.id, "sent");
  return added.id;
}

/** Empty wishes are stored as null, because leaving them out would keep the old ones. */
export const changeRequest = (id: string, { customerName, specialNotes, rooms, roof, outdoor, budget, neededBy, style, photos }: RequestWishes) =>
  updateDoc(at(id), toFirestoreData({
    customerName: customerName ?? "", specialNotes: specialNotes ?? "", rooms: rooms ?? [], roof: roof ?? null, outdoor: outdoor ?? [],
    budget: budget ?? null, neededBy: neededBy ?? null, style: style ?? null, photos: photos ?? [], updatedAt: now(),
  }));

export async function cancelRequest(id: string) {
  await updateDoc(at(id), newStatus("cancelled"));
  void tellOther(id, "cancelled");
}
/** `option` is the name of the version they like, when the designer offered several */
export async function approveDesign(id: string, option?: string) {
  await updateDoc(at(id), { ...newStatus("approved"), ...(option && { chosenOption: option }) });
  void tellOther(id, "approved");
}
export const removeRequest = (id: string) => deleteDoc(at(id));
export async function acceptRequest(id: string, dueDate: string) {
  await updateDoc(at(id), { ...newStatus("in_progress"), ...(isDay(dueDate) && { dueDate }) });
  void tellOther(id, "accepted");
}
export const setDueDate = (id: string, dueDate: string) => updateDoc(at(id), { dueDate: isDay(dueDate) ? dueDate : null, updatedAt: now() });
export async function declineRequest(id: string, reason: string) {
  await updateDoc(at(id), { ...newStatus("declined"), declineReason: reason.trim() });
  void tellOther(id, "declined");
}

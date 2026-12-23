import { collection, getDocs } from "firebase/firestore";
import type { DesignRequest } from "@/types/design";
import { matchDesigners, type DesignerProfile } from "./designers";
import { db } from "./firebase";
import { deadline, daysUntil, isOpen } from "./requests";

export async function fetchAllRequests(): Promise<DesignRequest[]> {
  const found = await getDocs(collection(db, "design_requests"));
  return found.docs.map(entry => ({ ...(entry.data() as DesignRequest), id: entry.id })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Days a customer may wait for an answer before someone should look at it */
export const PATIENCE = 3;
const DAY = 86_400_000;

export function isLate(request: DesignRequest, today = new Date()): boolean {
  const day = deadline(request);
  return !!day && isOpen(request) && daysUntil(day, today) < 0;
}
/** Nobody has answered it for days */
export const isUnanswered = (request: DesignRequest, now = Date.now()) => request.status === "pending" && now - new Date(request.createdAt).getTime() > PATIENCE * DAY;

export interface Workload { open: number; late: number; waiting: number }
/** What every designer has to do. */
export function workloads(requests: DesignRequest[], today = new Date()): Map<string, Workload> {
  const all = new Map<string, Workload>();
  for (const request of requests.filter(isOpen)) {
    const load = all.get(request.designerId) ?? { open: 0, late: 0, waiting: 0 };
    load.open++;
    load.late += Number(isLate(request, today));
    load.waiting += Number(request.status === "pending");
    all.set(request.designerId, load);
  }
  return all;
}

/** Who could take over a request: people with time who work in the wanted style first, the least busy of them on top. */
export function whoCouldTake(request: DesignRequest, designers: DesignerProfile[], requests: DesignRequest[]) {
  const loads = workloads(requests);
  return matchDesigners(designers.filter(({ id }) => id !== request.designerId), request.style ?? "")
    .map(({ designer, matches }) => ({ designer, matches, load: loads.get(designer.id) ?? { open: 0, late: 0, waiting: 0 } }))
    // One matching style is worth about two requests of spare time
    .sort((a, b) => Number(b.designer.available) - Number(a.designer.available) || (a.load.open + a.load.late - 2 * a.matches.length) - (b.load.open + b.load.late - 2 * b.matches.length) || a.designer.name.localeCompare(b.designer.name));
}

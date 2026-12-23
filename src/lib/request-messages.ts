import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query, writeBatch } from "firebase/firestore";
import type { DesignRequest, RequestMessage } from "@/types/design";
import { db } from "./firebase";

export const MAX_MESSAGE = 2000;

const messagesOf = (requestId: string) => collection(db, "design_requests", requestId, "messages");
/** Kept per person, as two people may share a computer. */
const seenKey = (requestId: string, uid: string) => `prism-seen-${uid}-${requestId}`;

/** Remembers on this device that the conversation was read. */
export function markSeen(requestId: string, uid: string) {
  try { localStorage.setItem(seenKey(requestId, uid), new Date().toISOString()); } catch { /* Private windows may refuse */ }
}

/** Whether the other person wrote something since the conversation was last read here. */
export function hasNews({ id, lastMessageAt, lastMessageBy }: Pick<DesignRequest, "id" | "lastMessageAt" | "lastMessageBy">, uid: string) {
  if (!lastMessageAt || lastMessageBy === uid) return false;
  try { return lastMessageAt > (localStorage.getItem(seenKey(id, uid)) ?? ""); } catch { return true; }
}

/** Only the customer can ask for changes, and only once there is a finished design to change. */
export const canAskForChanges = (request: DesignRequest, uid: string) => request.userId === uid && request.status === "completed";

/** Sends a comment. Asking for changes also hands the request back to the designer. */
export async function sendMessage(request: DesignRequest, uid: string, text: string, kind: RequestMessage["kind"]) {
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  batch.set(doc(messagesOf(request.id)), { authorId: uid, text: text.trim(), kind, createdAt: now });
  batch.update(doc(db, "design_requests", request.id), {
    lastMessageAt: now,
    lastMessageBy: uid,
    ...(kind === "change" && { status: "changes", updatedAt: now }),
  });
  await batch.commit();
}

/** The whole conversation, oldest first. Updates live; `null` while loading. */
export function useMessages(requestId: string) {
  const [messages, setMessages] = useState<RequestMessage[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => onSnapshot(
    query(messagesOf(requestId), orderBy("createdAt", "asc")),
    snapshot => {
      setMessages(snapshot.docs.map(d => ({ ...(d.data() as RequestMessage), id: d.id })));
      setFailed(false);
    },
    error => {
      console.error("Error loading messages:", error);
      setFailed(true);
    },
  ), [requestId]);
  return { messages, failed };
}

/** One request, kept up to date. `null` until it is loaded, or if it can't be read. */
export function useRequest(requestId: string | undefined) {
  const [request, setRequest] = useState<DesignRequest | null>(null);
  useEffect(() => {
    if (!requestId) return;
    return onSnapshot(
      doc(db, "design_requests", requestId),
      snapshot => setRequest(snapshot.exists() ? { ...(snapshot.data() as DesignRequest), id: snapshot.id } : null),
      error => console.warn("Could not load the request:", error),
    );
  }, [requestId]);
  return request?.id === requestId ? request : null;
}

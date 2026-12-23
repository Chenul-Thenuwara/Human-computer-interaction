import { addDoc, collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { auth, db } from "./firebase";

export type LogKind = "people" | "furniture" | "content" | "requests" | "messages";
export interface LogEntry {
  id: string;
  at: string;
  /** The admin who did it */
  by: string;
  byName: string;
  kind: LogKind;
  text: string;
  /** The site content before it was changed, as JSON, so it can be put back */
  before?: string;
}

/** Notes what an admin just did. It has happened already, so a failure is only noted. */
export async function logChange(kind: LogKind, text: string, before?: string) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, "admin_log"), { at: new Date().toISOString(), by: user.uid, byName: (user.displayName || "Admin").slice(0, 80), kind, text: text.slice(0, 300), ...(before && before.length < 500_000 && { before }) });
  } catch (error) {
    console.warn("The change wasn't noted in the history:", error);
  }
}

export async function fetchLog(count = 200): Promise<LogEntry[]> {
  const found = await getDocs(query(collection(db, "admin_log"), orderBy("at", "desc"), limit(count)));
  return found.docs.map(entry => ({ ...(entry.data() as Omit<LogEntry, "id">), id: entry.id }));
}

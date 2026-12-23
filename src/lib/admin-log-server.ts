import type { LogKind } from "./admin-log";
import { getAdminDb } from "./firebase-admin";

/** Notes what an admin did through the server. A failure doesn't undo it. */
export async function logOnServer(by: string, kind: LogKind, text: string) {
  try {
    const db = getAdminDb();
    const byName = String((await db.collection("users").doc(by).get()).data()?.displayName || "Admin").slice(0, 80);
    await db.collection("admin_log").add({ at: new Date().toISOString(), by, byName, kind, text: text.slice(0, 300) });
  } catch (error) {
    console.warn("The change wasn't noted in the history:", error instanceof Error ? error.message : error);
  }
}

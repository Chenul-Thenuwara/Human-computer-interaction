import { auth } from "./firebase";
import type { RequestEvent } from "./request-email";

/** Emails the other person about what just happened. It has been saved already, so a failure is only noted. */
export async function tellOther(requestId: string, event: RequestEvent): Promise<boolean> {
  try {
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch(`/api/requests/${encodeURIComponent(requestId)}/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ event }),
    });
    return response.ok && !!(await response.json()).emailed;
  } catch (error) {
    console.warn("No email was sent:", error);
    return false;
  }
}

import { auth } from "./firebase";

/** Calls one of the server's own addresses as the person who is signed in. Errors carry words that can be shown. */
export async function callServer<T = unknown>(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const response = await fetch(path, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, ...(body !== undefined && { body: JSON.stringify(body) }) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "The change wasn't saved. Please try again.");
  return data as T;
}

/** What to tell someone when it went wrong. Firebase's own messages are not for people. */
export const failureText = (error: unknown, otherwise = "The change wasn't saved. Please try again.") => (error instanceof Error && !("code" in error) && !(error instanceof TypeError) ? error.message : otherwise);

export interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
}

const LIMITS = { name: 100, email: 254, subject: 200, message: 5000 };

export function escapeHtml(value: string): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => entities[char]);
}

/** Returns a cleaned message, or an error suitable for showing to the sender. */
export function parseContactMessage(body: unknown): { data: ContactMessage } | { error: string } {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const read = (key: keyof ContactMessage) => (typeof input[key] === "string" ? (input[key] as string).trim() : "");
  const singleLine = (value: string) => value.replace(/[\r\n]+/g, " ");

  const data: ContactMessage = {
    name: singleLine(read("name")),
    email: read("email"),
    subject: singleLine(read("subject")),
    message: read("message"),
  };

  if (!data.name || !data.email || !data.message) return { error: "Please fill out all required fields." };
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(data.email)) return { error: "Please enter a valid email address." };
  for (const key of Object.keys(LIMITS) as (keyof ContactMessage)[]) {
    if (data[key].length > LIMITS[key]) return { error: `The ${key} is too long (maximum ${LIMITS[key]} characters).` };
  }
  return { data };
}

/** Sliding-window limiter. State is per server instance, so it slows abuse rather than fully preventing it. */
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    for (const [storedKey, times] of hits) {
      if (now - times[times.length - 1] >= windowMs) hits.delete(storedKey);
    }
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= max) return false;
    hits.set(key, [...recent, now]);
    return true;
  };
}

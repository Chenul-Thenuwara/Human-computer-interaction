import { deny, requireUser } from "@/lib/require-user";

/** Verifies the caller's Firebase ID token and that their profile is an active admin. */
export async function requireAdmin(request: Request) {
  const caller = await requireUser(request);
  if (caller.response) return caller;
  return caller.profile.role === "admin" ? caller : deny(403, "Admin access required");
}

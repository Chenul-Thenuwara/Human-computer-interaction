import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";

type AdminCheck = { uid: string; response?: never } | { uid?: never; response: NextResponse };

const deny = (status: 401 | 403, error: string): AdminCheck => ({
  response: NextResponse.json({ error }, { status }),
});

/** Verifies the caller's Firebase ID token and that their profile is an active admin. */
export async function requireAdmin(request: Request): Promise<AdminCheck> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return deny(401, "Not signed in");

  const auth = getAdminAuth();
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(token, true)).uid;
  } catch (error) {
    console.warn("Rejected admin request:", error instanceof Error ? error.message : error);
    return deny(401, "Your session is invalid or has expired");
  }

  const profile = (await getAdminDb().collection("users").doc(uid).get()).data();
  if (profile?.role !== "admin" || profile.status === "inactive") {
    return deny(403, "Admin access required");
  }
  return { uid };
}

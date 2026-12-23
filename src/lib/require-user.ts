import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";

type Profile = { role?: string; status?: string };
type UserCheck = { uid: string; /** In seconds */ signedInAt: number; profile: Profile; response?: never } | { response: NextResponse; uid?: never; signedInAt?: never; profile?: never };

export const deny = (status: 401 | 403, error: string) => ({ response: NextResponse.json({ error }, { status }) });

/** Verifies the caller's Firebase ID token and that their account is active. */
export async function requireUser(request: Request): Promise<UserCheck> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return deny(401, "Not signed in");

  let uid: string, signedInAt: number;
  try {
    ({ uid, auth_time: signedInAt } = await getAdminAuth().verifyIdToken(token, true));
  } catch (error) {
    console.warn("Rejected request:", error instanceof Error ? error.message : error);
    return deny(401, "Your session is invalid or has expired");
  }

  const profile = (await getAdminDb().collection("users").doc(uid).get()).data() as Profile | undefined;
  if (!profile || profile.status === "inactive") return deny(403, "This account is not active");
  return { uid, profile, signedInAt };
}

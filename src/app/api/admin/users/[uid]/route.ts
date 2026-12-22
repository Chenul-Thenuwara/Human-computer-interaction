import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { requireAdmin } from "@/lib/require-admin";

type Context = { params: Promise<{ uid: string }> };

// A profile can outlive its login account, so a missing account is not a failure.
async function ignoreMissingAccount(action: Promise<unknown>) {
  try {
    await action;
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
  }
}

async function handle(request: Request, { params }: Context, action: (uid: string) => Promise<NextResponse>) {
  try {
    const admin = await requireAdmin(request);
    if (admin.response) return admin.response;

    const { uid } = await params;
    if (uid === admin.uid) {
      return NextResponse.json({ error: "You cannot deactivate or delete your own account" }, { status: 400 });
    }
    return await action(uid);
  } catch (error) {
    console.error("Admin user request failed:", error);
    return NextResponse.json({ error: "The server could not complete this request" }, { status: 500 });
  }
}

/** Activates or deactivates a user, including their ability to sign in. */
export async function PATCH(request: Request, context: Context) {
  return handle(request, context, async (uid) => {
    const body = await request.json().catch(() => null);
    const status = body?.status;
    if (status !== "active" && status !== "inactive") {
      return NextResponse.json({ error: "Status must be 'active' or 'inactive'" }, { status: 400 });
    }

    const auth = getAdminAuth();
    await getAdminDb().collection("users").doc(uid).update({ status });
    await ignoreMissingAccount(auth.updateUser(uid, { disabled: status === "inactive" }));
    if (status === "inactive") await ignoreMissingAccount(auth.revokeRefreshTokens(uid));
    return NextResponse.json({ success: true });
  });
}

/** Deletes a user's login account and profile. */
export async function DELETE(request: Request, context: Context) {
  return handle(request, context, async (uid) => {
    await ignoreMissingAccount(getAdminAuth().deleteUser(uid));
    await getAdminDb().collection("users").doc(uid).delete();
    return NextResponse.json({ success: true });
  });
}

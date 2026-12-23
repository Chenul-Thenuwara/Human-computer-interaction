import { NextResponse } from "next/server";
import { logOnServer } from "@/lib/admin-log-server";
import { deleteAccount } from "@/lib/delete-account";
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

async function handle(request: Request, { params }: Context, action: (uid: string, log: (what: string) => Promise<void>) => Promise<NextResponse>) {
  try {
    const admin = await requireAdmin(request);
    if (admin.response) return admin.response;

    const { uid } = await params;
    if (uid === admin.uid) {
      return NextResponse.json({ error: "You cannot deactivate or delete your own account" }, { status: 400 });
    }
    const name = String((await getAdminDb().collection("users").doc(uid).get()).data()?.displayName || "someone");
    return await action(uid, what => logOnServer(admin.uid, "people", `${what} ${name}`));
  } catch (error) {
    console.error("Admin user request failed:", error);
    return NextResponse.json({ error: "The server could not complete this request" }, { status: 500 });
  }
}

/** Activates or deactivates a user, including their ability to sign in. */
export async function PATCH(request: Request, context: Context) {
  return handle(request, context, async (uid, log) => {
    const body = await request.json().catch(() => null);
    const status = body?.status;
    if (status !== "active" && status !== "inactive") {
      return NextResponse.json({ error: "Status must be 'active' or 'inactive'" }, { status: 400 });
    }

    const auth = getAdminAuth();
    await getAdminDb().collection("users").doc(uid).update({ status });
    // Nobody should send a request to someone who can't sign in
    const introduction = getAdminDb().collection("designer_profiles").doc(uid);
    if ((await introduction.get()).exists) await introduction.update({ hidden: status === "inactive" });
    await ignoreMissingAccount(auth.updateUser(uid, { disabled: status === "inactive" }));
    if (status === "inactive") await ignoreMissingAccount(auth.revokeRefreshTokens(uid));
    await log(status === "inactive" ? "Deactivated" : "Activated");
    return NextResponse.json({ success: true });
  });
}

/** Deletes a user with everything that is theirs. */
export async function DELETE(request: Request, context: Context) {
  return handle(request, context, async (uid, log) => {
    await deleteAccount(uid, { leaveOpen: true });
    await log("Deleted");
    return NextResponse.json({ success: true });
  });
}

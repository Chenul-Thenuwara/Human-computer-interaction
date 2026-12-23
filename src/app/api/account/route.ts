import { NextResponse } from "next/server";
import { deleteAccount, OpenRequestsError } from "@/lib/delete-account";
import { requireUser } from "@/lib/require-user";

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });
/** How long ago someone may have signed in to do this, in seconds */
const FRESH = 5 * 60;

/** Deletes the caller's own account and everything in it. */
export async function DELETE(request: Request) {
  try {
    const caller = await requireUser(request);
    if (caller.response) return caller.response;
    if (caller.profile.role === "admin") return refuse(400, "Another admin has to make you a customer first, so the site is never left without an admin.");
    // Someone who finds an open laptop shouldn't be able to do this
    if (Date.now() / 1000 - caller.signedInAt > FRESH) return refuse(401, "Please confirm that it's you, and try again.");
    await deleteAccount(caller.uid);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof OpenRequestsError) return refuse(409, "You still have open requests. Finish or decline them first, so no customer is left waiting.");
    console.error("Failed to delete an account:", error);
    return refuse(500, "Your account couldn't be deleted. Please try again, or write to us.");
  }
}

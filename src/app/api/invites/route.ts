import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { inviteId, inviteProblem, type Invite } from "@/lib/invites";
import { requireUser } from "@/lib/require-user";

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Turns the caller's account into a designer's, with an invitation that works once. */
export async function POST(request: Request) {
  try {
    const caller = await requireUser(request);
    if (caller.response) return caller.response;
    const token = (await request.json().catch(() => null))?.token;
    if (typeof token !== "string" || token.length < 20 || token.length > 100) return refuse(400, "This invitation doesn't exist any more. Ask for a new one.");
    if (caller.profile.role === "admin") return refuse(400, "You are an admin already.");

    const account = await getAdminAuth().getUser(caller.uid);
    const db = getAdminDb(), invites = db.collection("invites").doc(inviteId(token)), now = new Date().toISOString();
    // Two people opening the same link at once must not both get in
    const problem = await db.runTransaction(async change => {
      const invite = (await change.get(invites)).data() as Invite | undefined;
      const reason = inviteProblem(invite, account.email, now);
      if (reason) return reason;
      change.update(invites, { usedAt: now, usedBy: caller.uid });
      change.update(db.collection("users").doc(caller.uid), { role: "designer" });
      change.set(db.collection("designer_profiles").doc(caller.uid), { hidden: false }, { merge: true });
      return null;
    });
    return problem ? refuse(409, problem) : NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to accept an invitation:", error);
    return refuse(500, "The invitation couldn't be used. Please try again.");
  }
}

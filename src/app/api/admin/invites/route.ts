import { NextResponse } from "next/server";
import { logOnServer } from "@/lib/admin-log-server";
import { escapeHtml } from "@/lib/contact";
import { getAdminDb } from "@/lib/firebase-admin";
import { INVITE_DAYS, inviteId, newInviteToken, type Invite } from "@/lib/invites";
import { canSendMail, sendMail } from "@/lib/mail";
import { requireAdmin } from "@/lib/require-admin";
import { siteUrl } from "@/lib/site-url";

/** Makes a link that turns one account into a designer. Only the answer to this request holds it. */
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (admin.response) return admin.response;

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });

    const token = newInviteToken(), now = Date.now();
    const invite: Invite = { email, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + INVITE_DAYS * 86_400_000).toISOString(), createdBy: admin.uid };
    await getAdminDb().collection("invites").doc(inviteId(token)).set(invite);
    await logOnServer(admin.uid, "people", `Invited ${email || "someone"} as a designer`);

    const link = `${siteUrl()}/signup?invite=${token}`;
    let emailed = false;
    if (email && canSendMail()) {
      try {
        const text = `You are invited to join Prism as a designer. Customers send you their rooms, and you design them. This link works once, for ${INVITE_DAYS} days:`;
        await sendMail({ to: email, subject: "Join Prism as a designer", text: `Hello,\n\n${text}\n\n${link}\n\nPrism`, html: `<p>Hello,</p><p>${text}</p><p><a href="${escapeHtml(link)}">Join as a designer</a></p><p>Prism</p>` });
        emailed = true;
      } catch (error) {
        console.error("The invitation could not be emailed:", error);
      }
    }
    return NextResponse.json({ link, emailed });
  } catch (error) {
    console.error("Failed to invite someone:", error);
    return NextResponse.json({ error: "The invitation couldn't be made. Please try again." }, { status: 500 });
  }
}

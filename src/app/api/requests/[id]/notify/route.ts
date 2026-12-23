import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/contact";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { canSendMail, sendMail } from "@/lib/mail";
import { isRequestEvent, REQUEST_EMAILS, requestEmail } from "@/lib/request-email";
import { requireUser } from "@/lib/require-user";
import { siteUrl } from "@/lib/site-url";

/** Doing the same thing again and again must not flood the other person. */
const allowEmail = createRateLimiter(3, 60 * 60 * 1000);
/** A conversation goes back and forth quickly. One email is enough to say that it has started. */
const allowMessage = createRateLimiter(1, 15 * 60 * 1000);

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });
const notSent = () => NextResponse.json({ emailed: false });
const short = (value: unknown, otherwise: string) => String(value || otherwise).slice(0, 80);

/** Emails the other person about something the caller just did to a request. The address is never sent back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!canSendMail()) return notSent();

    const caller = await requireUser(request);
    if (caller.response) return caller.response;

    const event = (await request.json().catch(() => null))?.event;
    if (!isRequestEvent(event)) return refuse(400, "Unknown event");

    const { id } = await params;
    const db = getAdminDb();
    const found = (await db.collection("design_requests").doc(id).get()).data();
    const role = found?.designerId === caller.uid ? "designer" : found?.userId === caller.uid ? "customer" : null;
    const kind: { by: string; when?: string[] } = REQUEST_EMAILS[event];
    if (!found || !role || (kind.by !== "either" && kind.by !== role)) return refuse(403, "This is not your request");
    // The request has to show that it really happened
    if (kind.when && !kind.when.includes(found.status)) return refuse(409, "That did not happen to this request");
    if (event === "message") {
      if (found.lastMessageBy !== caller.uid) return refuse(409, "There is no new message");
      if (!allowMessage(`${id}-${caller.uid}`)) return notSent();
    } else if (!allowEmail(`${id}-${event}`)) return refuse(429, "They were emailed a moment ago");

    const recipient = role === "designer" ? found.userId : found.designerId;
    const read = async (collection: string, uid: string) => (await db.collection(collection).doc(uid).get()).data();
    const [profile, settings, designer, design, account] = await Promise.all([
      read("users", recipient),
      read("user_settings", recipient),
      read("users", found.designerId),
      found.designId ? read("designs", found.designId) : undefined,
      getAdminAuth().getUser(recipient),
    ]);
    if (!account.email || settings?.emails === false || profile?.status === "inactive") return notSent();

    const site = siteUrl();
    const toCustomer = role === "designer";
    const names = { customer: short(found.customerName, "Your customer"), designer: short(designer?.displayName, "Your designer"), design: short(design?.name, "Untitled Design") };
    await sendMail({
      to: account.email,
      ...requestEmail(event, {
        ...names,
        to: toCustomer ? short(found.customerName, "") : short(designer?.displayName, ""),
        link: event === "ready" && found.designId ? `${site}/design/view?id=${encodeURIComponent(found.designId)}` : `${site}/dashboard`,
        settingsLink: `${site}/dashboard/settings`,
      }),
    });
    return NextResponse.json({ emailed: true });
  } catch (error) {
    console.error("Failed to email about a request:", error);
    return refuse(500, "The email could not be sent");
  }
}

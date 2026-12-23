import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/contact";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { canSendMail, sendMail } from "@/lib/mail";
import { readyEmail } from "@/lib/ready-email";
import { requireUser } from "@/lib/require-user";
import { siteUrl } from "@/lib/site-url";

/** Finishing the same design again and again must not flood the customer. */
const allowEmail = createRateLimiter(3, 60 * 60 * 1000);

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Emails the customer that their design is ready. Only their designer can do this; the address is never sent back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!canSendMail()) return NextResponse.json({ emailed: false });

    const caller = await requireUser(request);
    if (caller.response) return caller.response;

    const { id } = await params;
    const db = getAdminDb();
    const found = (await db.collection("design_requests").doc(id).get()).data();
    if (!found || found.designerId !== caller.uid) return refuse(403, "This is not your request");
    if (found.status !== "completed" || !found.designId) return refuse(409, "This design is not finished");
    if (!allowEmail(id)) return refuse(429, "The customer was emailed a moment ago");

    const [customer, design] = await Promise.all([
      getAdminAuth().getUser(found.userId),
      db.collection("designs").doc(found.designId).get(),
    ]);
    if (!customer.email) return NextResponse.json({ emailed: false });
    await sendMail({
      to: customer.email,
      ...readyEmail({
        customerName: String(found.customerName ?? "").slice(0, 80),
        designName: String(design.data()?.name || "Untitled Design").slice(0, 80),
        link: `${siteUrl()}/design/view?id=${encodeURIComponent(found.designId)}`,
      }),
    });
    return NextResponse.json({ emailed: true });
  } catch (error) {
    console.error("Failed to tell the customer:", error);
    return refuse(500, "The email could not be sent");
  }
}

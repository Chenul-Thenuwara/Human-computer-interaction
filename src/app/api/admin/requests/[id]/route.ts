import { NextResponse } from "next/server";
import { logOnServer } from "@/lib/admin-log-server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { canSendMail, sendMail } from "@/lib/mail";
import { requestEmail, type RequestEvent } from "@/lib/request-email";
import { requireAdmin } from "@/lib/require-admin";
import { siteUrl } from "@/lib/site-url";

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Gives a request to another designer, together with the design that was started for it. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin(request);
    if (admin.response) return admin.response;
    const designerId = (await request.json().catch(() => null))?.designerId;
    if (typeof designerId !== "string" || !designerId) return refuse(400, "Choose a designer");

    const { id } = await params, db = getAdminDb();
    const requests = db.collection("design_requests").doc(id);
    const [found, designer] = [(await requests.get()).data(), (await db.collection("users").doc(designerId).get()).data()];
    if (!found) return refuse(404, "This request doesn't exist any more");
    if (designer?.role !== "designer" || designer.status === "inactive") return refuse(400, "This person isn't a designer any more");
    if (found.designerId === designerId) return refuse(400, "They have this request already");
    if (designerId === found.userId) return refuse(400, "Nobody can design for themselves");
    if (!["pending", "in_progress", "changes", "declined"].includes(found.status)) return refuse(409, "Finished and cancelled requests can't be moved");

    const now = new Date().toISOString(), batch = db.batch();
    batch.update(requests, { designerId, assignedAt: now, updatedAt: now, ...(found.status === "declined" && { status: "pending", statusAt: now, declineReason: null }) });
    if (found.designId) {
      const design = db.collection("designs").doc(found.designId);
      // The new designer goes on where the last one stopped
      if ((await design.get()).data()?.userId === found.designerId) batch.update(design, { userId: designerId });
      // The public copy carries the last designer's name
      batch.delete(db.collection("showcase").doc(found.designId));
    }
    await batch.commit();

    const customer = String(found.customerName || "A customer").slice(0, 80), name = String(designer.displayName || "Your designer").slice(0, 80);
    await logOnServer(admin.uid, "requests", `Gave ${customer}'s request to ${name}`);
    const tell = async (uid: string, event: RequestEvent, to: string) => {
      const [settings, account] = await Promise.all([db.collection("user_settings").doc(uid).get(), getAdminAuth().getUser(uid)]);
      if (!account.email || settings.data()?.emails === false) return;
      await sendMail({ to: account.email, ...requestEmail(event, { customer, designer: name, design: "", to, link: `${siteUrl()}/dashboard`, settingsLink: `${siteUrl()}/dashboard/settings` }) });
    };
    if (canSendMail()) {
      const results = await Promise.allSettled([tell(designerId, "assigned", name), tell(found.userId, "new_designer", String(found.customerName ?? "").slice(0, 80))]);
      results.forEach(result => { if (result.status === "rejected") console.error("An email about a moved request failed:", result.reason); });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to move a request:", error);
    return refuse(500, "The request couldn't be moved. Please try again.");
  }
}

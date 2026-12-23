import { NextResponse } from "next/server";
import { createRateLimiter, escapeHtml, parseContactMessage, type ContactMessage } from "@/lib/contact";
import { getAdminDb } from "@/lib/firebase-admin";
import { canSendMail, sendMail } from "@/lib/mail";

const allowRequest = createRateLimiter(5, 10 * 60 * 1000);

/** Puts the message in the admins' inbox. Without server credentials there is only the email. */
async function keep(message: ContactMessage): Promise<boolean> {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY && !process.env.GOOGLE_APPLICATION_CREDENTIALS) return false;
  try {
    await getAdminDb().collection("contact_messages").add({ ...message, createdAt: new Date().toISOString() });
    return true;
  } catch (error) {
    console.error("Failed to keep a contact message:", error);
    return false;
  }
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!allowRequest(ip)) {
    return NextResponse.json({ error: "Too many messages. Please try again in a few minutes." }, { status: 429 });
  }

  const parsed = parseContactMessage(await req.json().catch(() => null));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { name, email, subject, message } = parsed.data;

  const kept = await keep(parsed.data);
  if (!canSendMail()) {
    if (kept) return NextResponse.json({ success: true });
    if (process.env.NODE_ENV !== "production") {
      console.log("[DEV MODE] SMTP is not configured. Captured contact message:", parsed.data);
      return NextResponse.json({ success: true });
    }
    console.error("Contact form is unavailable: SMTP_USER and SMTP_PASS are not set");
    return NextResponse.json({ error: "Messages cannot be sent right now. Please try again later." }, { status: 503 });
  }

  try {
    await sendMail({
      to: process.env.CONTACT_EMAIL || process.env.SMTP_USER,
      replyTo: email,
      subject: subject || `New Contact from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
      html: `
        <h2>New Contact Request</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <hr />
        <p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>
      `,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to send contact email:", error);
    if (kept) return NextResponse.json({ success: true });
    return NextResponse.json({ error: "Your message could not be sent. Please try again later." }, { status: 500 });
  }
}

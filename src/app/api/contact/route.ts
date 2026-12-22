import { NextResponse } from "next/server";
import { createRateLimiter, escapeHtml, parseContactMessage } from "@/lib/contact";
import { canSendMail, sendMail } from "@/lib/mail";

const allowRequest = createRateLimiter(5, 10 * 60 * 1000);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!allowRequest(ip)) {
    return NextResponse.json({ error: "Too many messages. Please try again in a few minutes." }, { status: 429 });
  }

  const parsed = parseContactMessage(await req.json().catch(() => null));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { name, email, subject, message } = parsed.data;

  if (!canSendMail()) {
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
    return NextResponse.json({ error: "Your message could not be sent. Please try again later." }, { status: 500 });
  }
}

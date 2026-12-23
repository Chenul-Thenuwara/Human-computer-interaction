import nodemailer, { type SendMailOptions } from "nodemailer";

export const canSendMail = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

/** Sends one email from the site's own address. Check `canSendMail` first. */
export async function sendMail(message: Omit<SendMailOptions, "from">) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  const port = Number(SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transporter.sendMail({ from: SMTP_USER, ...message });
}

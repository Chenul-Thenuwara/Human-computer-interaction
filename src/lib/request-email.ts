import type { RequestStatus } from "@/types/design";
import { escapeHtml } from "./contact";

type Names = { customer: string; designer: string; design: string };
interface EmailKind {
  /** Who does it. The other one gets the email. */
  by: "customer" | "designer" | "either" | "admin";
  /** The states a request can be in right after it. Missing means any. */
  when?: RequestStatus[];
  subject: (names: Names) => string;
  news: (names: Names) => string;
  button: string;
}

/** Everything the other person hears about by email. */
export const REQUEST_EMAILS = {
  sent: { by: "customer", when: ["pending"], subject: ({ customer }) => `New design request from ${customer}`, news: ({ customer }) => `${customer} asked you to design their rooms. Have a look at the request, and accept or decline it.`, button: "Open the request" },
  accepted: { by: "designer", when: ["in_progress"], subject: ({ designer }) => `${designer} started on your design`, news: ({ designer }) => `${designer} accepted your request and is working on it. You can write to each other at any time.`, button: "Open your dashboard" },
  declined: { by: "designer", when: ["declined"], subject: () => "Your design request was declined", news: ({ designer }) => `${designer} can't take your request. You can read why on your dashboard, and send it to another designer with one press.`, button: "Choose another designer" },
  ready: { by: "designer", when: ["completed"], subject: () => "Your design is ready", news: ({ design }) => `Your design “${design}” is ready. You can look around it in 3D, walk through it, and ask your designer for changes.`, button: "Open your design" },
  changes: { by: "customer", when: ["changes"], subject: ({ customer }) => `${customer} asked for changes`, news: ({ customer, design }) => `${customer} looked at “${design}” and would like something different.`, button: "See what to change" },
  approved: { by: "customer", when: ["approved"], subject: ({ customer }) => `${customer} loves the design`, news: ({ customer, design }) => `${customer} is happy with “${design}”. Well done!`, button: "Open your dashboard" },
  cancelled: { by: "customer", when: ["cancelled"], subject: ({ customer }) => `${customer} cancelled the request`, news: ({ customer }) => `${customer} cancelled their request, so you can stop working on it.`, button: "Open your dashboard" },
  assigned: { by: "admin", subject: ({ customer }) => `${customer}'s request is now yours`, news: ({ customer }) => `An admin gave you the request of ${customer}. Everything that was started for it is on your dashboard.`, button: "Open the request" },
  new_designer: { by: "admin", subject: ({ designer }) => `${designer} is your new designer`, news: ({ designer }) => `${designer} is taking over your design. You don't have to do anything, and your messages are still there.`, button: "Open your dashboard" },
  message: { by: "either", subject: () => "You have a new message", news: () => "There is a new message about your design.", button: "Read the message" },
} satisfies Record<string, EmailKind>;

export type RequestEvent = keyof typeof REQUEST_EMAILS;
export const isRequestEvent = (value: unknown): value is RequestEvent => typeof value === "string" && Object.hasOwn(REQUEST_EMAILS, value);

/** The email about something that happened to a request. */
export function requestEmail(event: RequestEvent, { to, link, settingsLink, ...names }: Names & { to: string; link: string; settingsLink: string }) {
  const { subject, news, button }: EmailKind = REQUEST_EMAILS[event];
  const hello = to ? `Hello ${to},` : "Hello,";
  const text = news(names);
  const why = "You get this email because it is about your design. You can turn these emails off in your settings:";
  return {
    // A name can't start a new line in the email's headers
    subject: subject(names).replace(/[\r\n]+/g, " "),
    text: `${hello}\n\n${text}\n\n${button}: ${link}\n\nPrism\n\n${why} ${settingsLink}`,
    html: `
      <div style="background:#10251f;padding:32px 16px;font-family:Georgia,serif;color:#ffffff">
        <div style="max-width:520px;margin:0 auto">
          <p style="font-size:28px;margin:0 0 24px">Prism</p>
          <p style="font-size:17px;line-height:1.6">${escapeHtml(hello)}</p>
          <p style="font-size:17px;line-height:1.6">${escapeHtml(text)}</p>
          <p style="margin:32px 0"><a href="${escapeHtml(link)}" style="background:#f3b5a1;color:#233529;padding:14px 28px;border-radius:999px;text-decoration:none;font-size:17px">${escapeHtml(button)}</a></p>
          <p style="font-size:14px;line-height:1.6;color:#c9d6cf">${why} <a href="${escapeHtml(settingsLink)}" style="color:#c9d6cf">Settings</a></p>
        </div>
      </div>
    `,
  };
}

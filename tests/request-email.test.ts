import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = { verifyIdToken: vi.fn(), getUser: vi.fn() };
const store: Record<string, Record<string, Record<string, unknown>>> = {};
const sendMail = vi.fn();

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => auth,
  getAdminDb: () => ({ collection: (name: string) => ({ doc: (id: string) => ({ get: async () => ({ data: () => store[name]?.[id] }) }) }) }),
}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

import { POST } from "@/app/api/requests/[id]/notify/route";
import { REQUEST_EMAILS, requestEmail, type RequestEvent } from "@/lib/request-email";

const call = (id: string, event: string, token?: string) => POST(
  new Request("http://evil.example/api", { method: "POST", body: JSON.stringify({ event }), headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  { params: Promise.resolve({ id }) },
);

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("SMTP_USER", "home@example.com");
  vi.stubEnv("SMTP_PASS", "test");
  vi.stubEnv("SITE_URL", "https://prism.example/");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  auth.verifyIdToken.mockImplementation(async (token: string) => {
    if (token === "bad") throw new Error("invalid");
    return { uid: token, auth_time: 1 };
  });
  auth.getUser.mockImplementation(async (uid: string) => ({ email: `${uid}@example.com` }));
  const both = { userId: "maya", designerId: "dee", designId: "d", customerName: "Maya" };
  store.users = { dee: { role: "designer", displayName: "Dee" }, max: { role: "designer" }, gone: { role: "designer", status: "inactive" }, maya: { role: "user" }, quiet: { role: "user" } };
  store.user_settings = { quiet: { emails: false } };
  store.designs = { d: { name: "Loft <b>" } };
  store.design_requests = {
    done: { ...both, status: "completed" }, often: { ...both, status: "completed" }, open: { ...both, status: "in_progress" }, fresh: { ...both, designId: undefined, status: "pending" },
    left: { ...both, designerId: "gone", status: "completed" }, away: { ...both, designerId: "gone", status: "pending" }, hush: { ...both, userId: "quiet", status: "completed" },
    talk: { ...both, status: "in_progress", lastMessageBy: "maya" },
  };
});

describe("emails about a request", () => {
  it.each([
    ["done", "ready", undefined, 401], ["done", "ready", "bad", 401], ["done", "ready", "max", 403], ["done", "ready", "maya", 403], ["left", "ready", "gone", 403], ["nothing", "ready", "dee", 403],
    ["open", "ready", "dee", 409], ["fresh", "sent", "dee", 403], ["done", "approved", "maya", 409], ["talk", "message", "dee", 409], ["done", "toString", "dee", 400],
  ])("refuses %s / %s from %s with %i and sends nothing", async (id, event, token, status) => {
    expect((await call(id, event, token)).status).toBe(status);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("sends the customer a link to the site's own address, without telling the designer theirs", async () => {
    expect(await (await call("done", "ready", "dee")).text()).toBe('{"emailed":true}');
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe("maya@example.com");
    expect(mail.text).toContain("https://prism.example/design/view?id=d");
    expect(mail.html).toContain("Loft &lt;b&gt;");
    expect(mail.html).not.toContain("evil.example");
  });

  it("tells the designer about a new request", async () => {
    expect((await call("fresh", "sent", "maya")).status).toBe(200);
    expect(sendMail.mock.calls[0][0]).toMatchObject({ to: "dee@example.com", subject: "New design request from Maya" });
  });

  it("respects people who want no emails, or can't sign in", async () => {
    expect(await (await call("hush", "ready", "dee")).json()).toEqual({ emailed: false });
    expect(await (await call("away", "sent", "maya")).json()).toEqual({ emailed: false });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("stops after three of the same in an hour, and sends one email per conversation", async () => {
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await call("often", "ready", "dee")).status);
    expect(statuses).toEqual([200, 200, 200, 429]);
    sendMail.mockClear();
    await call("talk", "message", "maya");
    expect(await (await call("talk", "message", "maya")).json()).toEqual({ emailed: false });
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("says so when email is not set up", async () => {
    vi.stubEnv("SMTP_USER", "");
    expect(await (await call("done", "ready", "dee")).json()).toEqual({ emailed: false });
  });

  it("writes every email with a greeting, a link and a way to turn them off", () => {
    for (const event of Object.keys(REQUEST_EMAILS) as RequestEvent[]) {
      const mail = requestEmail(event, { to: "", customer: "Maya\r\nBcc: all@example.com", designer: "Dee", design: "Loft", link: "https://prism.example/x", settingsLink: "https://prism.example/s" });
      expect(mail.text).toMatch(/^Hello,\n/);
      expect(mail.text).toContain("https://prism.example/x");
      expect(mail.text).toContain("https://prism.example/s");
      expect(mail.subject).not.toMatch(/[\r\n]/);
    }
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = { verifyIdToken: vi.fn(), getUser: vi.fn() };
const store: Record<string, Record<string, Record<string, unknown>>> = {};
const sendMail = vi.fn();

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => auth,
  getAdminDb: () => ({ collection: (name: string) => ({ doc: (id: string) => ({ get: async () => ({ data: () => store[name]?.[id] }) }) }) }),
}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

import { POST } from "@/app/api/requests/[id]/ready/route";
import { readyEmail } from "@/lib/ready-email";

const call = (id: string, token?: string) => POST(
  new Request("http://evil.example/api", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {} }),
  { params: Promise.resolve({ id }) },
);

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("SMTP_USER", "shop@example.com");
  vi.stubEnv("SMTP_PASS", "test");
  vi.stubEnv("SITE_URL", "https://prism.example/");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  auth.verifyIdToken.mockImplementation(async (token: string) => {
    if (token === "bad") throw new Error("invalid");
    return { uid: token };
  });
  auth.getUser.mockResolvedValue({ email: "maya@example.com" });
  store.users = { dee: { role: "designer" }, max: { role: "designer" }, gone: { role: "designer", status: "inactive" }, maya: { role: "user" } };
  store.designs = { d: { name: "Loft <b>" } };
  store.design_requests = {
    done: { userId: "maya", designerId: "dee", status: "completed", designId: "d", customerName: "Maya" },
    often: { userId: "maya", designerId: "dee", status: "completed", designId: "d" },
    open: { userId: "maya", designerId: "dee", status: "in_progress", designId: "d" },
    left: { userId: "maya", designerId: "gone", status: "completed", designId: "d" },
  };
});

describe("telling a customer their design is ready", () => {
  it.each([["done", undefined, 401], ["done", "bad", 401], ["done", "max", 403], ["done", "maya", 403], ["left", "gone", 403], ["nothing", "dee", 403], ["open", "dee", 409]])(
    "refuses request %s from %s with %i and sends nothing",
    async (id, token, status) => {
      expect((await call(id, token)).status).toBe(status);
      expect(sendMail).not.toHaveBeenCalled();
    },
  );

  it("emails the customer a link to the site's own address, without telling the designer theirs", async () => {
    const response = await call("done", "dee");
    expect(await response.text()).toBe('{"emailed":true}');
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe("maya@example.com");
    expect(mail.text).toContain("https://prism.example/design/view?id=d");
    expect(mail.html).toContain("Loft &lt;b&gt;");
    expect(mail.html).not.toContain("evil.example");
  });

  it("stops after three emails in an hour", async () => {
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await call("often", "dee")).status);
    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it("says so when email is not set up", async () => {
    vi.stubEnv("SMTP_USER", "");
    expect(await (await call("done", "dee")).json()).toEqual({ emailed: false });
  });

  it("greets people without a name", () => {
    expect(readyEmail({ customerName: "", designName: "Loft", link: "https://prism.example" }).text).toMatch(/^Hello,\n/);
  });
});

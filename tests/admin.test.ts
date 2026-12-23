import { beforeEach, describe, expect, it, vi } from "vitest";

/** A small stand-in for the server's database */
const store: Record<string, Record<string, Record<string, unknown>>> = {};
const place = (name: string, id: string) => ({ name, id, get: async () => ({ exists: !!store[name]?.[id], data: () => store[name]?.[id] }), set: async (data: object) => { (store[name] ??= {})[id] = { ...data }; } });
type Place = ReturnType<typeof place>;
const change = () => ({
  get: (ref: Place) => ref.get(),
  update: ({ name, id }: Place, data: object) => { store[name][id] = { ...store[name][id], ...data }; },
  set: ({ name, id }: Place, data: object) => { (store[name] ??= {})[id] = { ...store[name]?.[id], ...data }; },
  delete: ({ name, id }: Place) => { delete store[name]?.[id]; },
  commit: async () => {},
});
const db = {
  collection: (name: string) => ({ doc: (id: string) => place(name, id), add: async (data: object) => { (store[name] ??= {})[`n${Object.keys(store[name] ?? {}).length}`] = { ...data }; } }),
  batch: change,
  runTransaction: async (run: (tools: ReturnType<typeof change>) => unknown) => run(change()),
};
const sendMail = vi.fn();
vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({ verifyIdToken: async (token: string) => ({ uid: token, auth_time: 1 }), getUser: async (uid: string) => ({ email: `${uid}@example.com` }) }),
  getAdminDb: () => db,
}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

import { POST as invite } from "@/app/api/admin/invites/route";
import { PATCH as move } from "@/app/api/admin/requests/[id]/route";
import { POST as contact } from "@/app/api/contact/route";
import { POST as accept } from "@/app/api/invites/route";
import { isLate, isUnanswered, whoCouldTake, workloads } from "@/lib/admin-requests";
import { replyAddress } from "@/lib/contact-inbox";
import type { DesignerProfile } from "@/lib/designers";
import { parseCsv, readFurniture, SAMPLE_CSV } from "@/lib/furniture-csv";
import { inviteId, inviteProblem } from "@/lib/invites";
import { noticesFrom } from "@/lib/notices";
import { changedParts, EMPTY_CONTENT } from "@/lib/site-content";
import type { DesignRequest } from "@/types/design";

const ask = (method: string, as: string, body: unknown) => new Request("http://localhost/x", { method, headers: { Authorization: `Bearer ${as}` }, body: JSON.stringify(body) });
const moveTo = (id: string, designerId: unknown, as = "boss") => move(ask("PATCH", as, { designerId }), { params: Promise.resolve({ id }) });
const request = (extra: Partial<DesignRequest>): DesignRequest => ({ id: "r", userId: "maya", designerId: "liam", customerName: "Maya", rooms: [], status: "pending", createdAt: "2030-01-01T00:00:00Z", updatedAt: "2030-01-01T00:00:00Z", ...extra }) as DesignRequest;

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("SITE_URL", "https://prism.example");
  vi.stubEnv("SMTP_USER", "");
  for (const name of Object.keys(store)) delete store[name];
  store.users = { boss: { role: "admin", displayName: "Nora" }, liam: { role: "designer", displayName: "Liam" }, priya: { role: "designer", displayName: "Priya" }, off: { role: "designer", status: "inactive" }, maya: { role: "user" }, ann: { role: "user" } };
  store.designs = { d: { userId: "liam", name: "Loft" } };
  store.showcase = { d: { designerName: "Liam" } };
  store.design_requests = { r: { userId: "maya", designerId: "liam", customerName: "Maya", status: "in_progress", designId: "d" }, no: { userId: "maya", designerId: "liam", status: "declined", declineReason: "Busy" }, done: { userId: "maya", designerId: "liam", status: "approved" } };
});

describe("giving a request to another designer", () => {
  it("moves the request with its design, and notes who did it", async () => {
    expect((await moveTo("r", "priya")).status).toBe(200);
    expect(store.design_requests.r).toMatchObject({ designerId: "priya", status: "in_progress" });
    expect(store.designs.d.userId).toBe("priya");
    expect(store.showcase.d).toBeUndefined();
    expect(Object.values(store.admin_log)).toMatchObject([{ by: "boss", byName: "Nora", kind: "requests", text: "Gave Maya's request to Priya" }]);
  });
  it("opens a declined request again", async () => {
    await moveTo("no", "priya");
    expect(store.design_requests.no).toMatchObject({ designerId: "priya", status: "pending", declineReason: null });
  });
  it.each([["r", "liam", "boss", 400], ["r", "off", "boss", 400], ["r", "ann", "boss", 400], ["r", undefined, "boss", 400], ["done", "priya", "boss", 409], ["none", "priya", "boss", 404], ["r", "priya", "liam", 403], ["r", "priya", "maya", 403]])("refuses %s to %s by %s", async (id, to, as, status) => {
    const before = structuredClone(store);
    expect((await moveTo(id, to, as)).status).toBe(status);
    expect(store).toEqual(before);
  });
  it("emails both people", async () => {
    vi.stubEnv("SMTP_USER", "home@example.com");
    vi.stubEnv("SMTP_PASS", "x");
    store.user_settings = { maya: { emails: false } };
    await moveTo("r", "priya");
    expect(sendMail.mock.calls.map(([mail]) => [mail.to, mail.subject])).toEqual([["priya@example.com", "Maya's request is now yours"]]);
  });
});

describe("inviting a designer", () => {
  const make = async (email = "") => new URL((await (await invite(ask("POST", "boss", { email }))).json()).link).searchParams.get("invite")!;
  it("works once, and the database never holds the link", async () => {
    const token = await make();
    expect(JSON.stringify(store)).not.toContain(token);
    expect((await accept(ask("POST", "ann", { token }))).status).toBe(200);
    expect(store.users.ann.role).toBe("designer");
    expect(store.designer_profiles.ann).toEqual({ hidden: false });
    expect((await accept(ask("POST", "maya", { token }))).status).toBe(409);
    expect(store.users.maya.role).toBe("user");
  });
  it("is only for the invited address", async () => {
    const token = await make("Ann@Example.com");
    expect((await accept(ask("POST", "maya", { token }))).status).toBe(409);
    expect((await accept(ask("POST", "ann", { token }))).status).toBe(200);
  });
  it("runs out, and can't be made by others or up", async () => {
    const token = await make();
    store.invites[inviteId(token)].expiresAt = "2020-01-01T00:00:00Z";
    expect((await accept(ask("POST", "ann", { token }))).status).toBe(409);
    expect((await accept(ask("POST", "ann", { token: "x".repeat(32) }))).status).toBe(409);
    expect((await accept(ask("POST", "ann", { token: 1 }))).status).toBe(400);
    expect((await invite(ask("POST", "liam", {}))).status).toBe(403);
    expect((await invite(ask("POST", "boss", { email: "nope" }))).status).toBe(400);
    expect(inviteProblem(undefined, "a@b.co")).toContain("doesn't exist");
  });
});

it("keeps contact messages when the server can, even without email", async () => {
  const send = () => contact(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ name: "Ann", email: "ann@example.com", subject: "Hi", message: "Hello" }) }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_KEY", "{}");
  vi.stubEnv("NODE_ENV", "production");
  expect((await send()).status).toBe(200);
  expect(Object.values(store.contact_messages)).toMatchObject([{ name: "Ann", message: "Hello" }]);
  vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_KEY", "");
  expect((await send()).status).toBe(503);
});

describe("what needs an admin", () => {
  const today = new Date(2030, 0, 10);
  it("finds late and unanswered requests and how busy everyone is", () => {
    const late = request({ status: "in_progress", neededBy: "2030-01-09" });
    expect([isLate(late, today), isLate(request({ neededBy: "2030-01-10" }), today), isLate(request({ status: "approved", neededBy: "2030-01-01" }), today)]).toEqual([true, false, false]);
    expect([isUnanswered(request({}), today.getTime()), isUnanswered(request({ createdAt: "2030-01-09T00:00:00Z" }), today.getTime()), isUnanswered(late, today.getTime())]).toEqual([true, false, false]);
    expect(workloads([late, request({}), request({ status: "declined" })], today).get("liam")).toEqual({ open: 2, late: 1, waiting: 1 });
  });
  it("suggests someone free who knows the style, and never the same designer", () => {
    const designer = (id: string, styles: string[] = [], available = true): DesignerProfile => ({ id, name: id, intro: "", styles, available });
    const people = [designer("liam", ["Coastal"]), designer("busy", ["Coastal"]), designer("free"), designer("away", ["Coastal"], false)];
    const load = [1, 2, 3].map(n => request({ id: `b${n}`, designerId: "busy" }));
    expect(whoCouldTake(request({ style: "Coastal" }), people, load.slice(0, 1)).map(({ designer: { id } }) => id)).toEqual(["busy", "free", "away"]);
    expect(whoCouldTake(request({ style: "Coastal" }), people, load).map(({ designer: { id } }) => id)).toEqual(["free", "busy", "away"]);
  });
  it("tells both people about a new designer", () => {
    const moved = request({ designerId: "priya", status: "in_progress", assignedAt: "2030-01-05T00:00:00Z", statusAt: "2030-01-02T00:00:00Z" });
    expect(noticesFrom([moved], "priya").map(({ text }) => text)).toEqual(["Maya's request is now yours"]);
    expect(noticesFrom([moved], "maya", () => "Priya")[0].text).toBe("Priya is your new designer");
  });
});

describe("furniture from a spreadsheet", () => {
  const categories = [{ id: "bench", label: "Benches" }];
  it("reads quotes, new lines and Excel's semicolons", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""\nz",2\n\n')).toEqual([["a", "b"], ['x, "y"\nz', "2"]]);
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
  });
  it("reads its own example as drafts", () => {
    expect(readFurniture(SAMPLE_CSV, categories)).toEqual({ rows: [{ line: 2, name: "Oak bench", item: { name: "Oak bench", type: "bench", width: 1.4, depth: 0.4, height: 0.45, estimate: 180, description: "Solid oak, for two people", color: "#B08D6A", hidden: true, imageUrl: "", modelUrl: "" } }] });
  });
  it("explains what is wrong with a row and keeps the others", () => {
    const result = readFurniture("Name;Type;Width;Depth;Height;Colour\nA;bench;1,2;0,4;0,5;\nB;boat;1;1;1;\nC;bench;x;1;1;\n;bench;1;1;1;\nD;bench;1;1;1;red", categories);
    if ("error" in result) throw new Error(result.error);
    expect(result.rows.map(({ problem }) => problem?.slice(0, 20))).toEqual([undefined, "There is no category", "Width, depth and hei", "It has no name", "The colour must look"]);
    expect(result.rows[0].item).toMatchObject({ width: 1.2, estimate: 0 });
    expect(readFurniture("Name,Width\nA,1", categories)).toEqual({ error: "The first row has no column for category, depth, height." });
    expect(readFurniture("", categories)).toHaveProperty("error");
  });
});

it("names what changed, and writes replies that open in a mail app", () => {
  expect(changedParts(EMPTY_CONTENT, { ...EMPTY_CONTENT, currency: "LKR", founded: "2020", serviceNote: "x" })).toBe("the currency, the design service and the founding year");
  expect(changedParts(EMPTY_CONTENT, EMPTY_CONTENT)).toBe("the site content");
  const link = replyAddress({ name: "Ann", email: "ann?bcc=x@example.com", subject: "A & B", message: "One\nTwo" });
  expect(link.startsWith("mailto:ann%3Fbcc%3Dx@example.com?subject=Re%3A%20A%20%26%20B&body=")).toBe(true);
});

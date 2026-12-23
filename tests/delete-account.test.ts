import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const store = new Map<string, Doc>();
const deleteUser = vi.fn(), verifyIdToken = vi.fn(), deleteFiles = vi.fn();
const ref = (path: string) => ({
  path,
  id: path.split("/").pop()!,
  get: async () => ({ data: () => store.get(path), exists: store.has(path) }),
  update: async (data: Doc) => { store.set(path, Object.fromEntries(Object.entries({ ...store.get(path), ...data }).filter(([, value]) => value !== "GONE"))); },
  delete: async () => { store.delete(path); },
});
vi.mock("@/lib/firebase-admin", () => ({ getAdminAuth: () => ({ deleteUser, verifyIdToken }), getAdminDb: () => db }));
vi.mock("../src/lib/firebase-admin", () => ({ getAdminAuth: () => ({ deleteUser, verifyIdToken }), getAdminDb: () => db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { delete: () => "GONE" } }));
vi.mock("firebase-admin/storage", () => ({ getStorage: () => ({ bucket: () => ({ deleteFiles }) }) }));
const db = {
  collection: (name: string) => ({
    doc: (id: string) => ref(`${name}/${id}`),
    where: (field: string, _: string, value: unknown) => ({ get: async () => ({ docs: [...store].filter(([path, data]) => path.split("/").length === 2 && path.startsWith(`${name}/`) && data[field] === value).map(([path, data]) => ({ id: path.split("/")[1], ref: ref(path), data: () => data })) }) }),
  }),
  recursiveDelete: async ({ path }: { path: string }) => { for (const key of [...store.keys()]) if (key === path || key.startsWith(`${path}/`)) store.delete(key); },
};

import { deleteAccount, OpenRequestsError } from "../src/lib/delete-account";
import { DELETE } from "../src/app/api/account/route";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "bucket");
  deleteFiles.mockResolvedValue(undefined);
  store.clear();
  for (const [path, data] of Object.entries({
    "users/maya": { role: "user" }, "users/dee": { role: "designer" }, "users/boss": { role: "admin" }, "user_settings/maya": {}, "designer_profiles/dee": { name: "Dee" },
    "designs/own": { userId: "maya" }, "showcase/own": {}, "design_links/l": { ownerId: "maya" }, "todos/t": { userId: "dee" },
    "designs/made": { userId: "dee", customerName: "Maya", specialNotes: "Alarm code", requestId: "done", name: "Loft" }, "designs/private": { userId: "dee" },
    "design_requests/done": { userId: "maya", designerId: "dee", status: "completed", designId: "made" }, "design_requests/done/messages/m": { text: "Hi" },
  })) store.set(path, data as Doc);
});

describe("deleting an account", () => {
  it("removes everything of a customer and leaves the designer's work without their details", async () => {
    await deleteAccount("maya");
    expect([...store.keys()].sort()).toEqual(["designer_profiles/dee", "designs/made", "designs/private", "todos/t", "users/boss", "users/dee"]);
    expect(store.get("designs/made")).toEqual({ userId: "dee", customerName: "", name: "Loft" });
    expect(deleteUser).toHaveBeenCalledWith("maya");
    expect(deleteFiles).toHaveBeenCalledWith({ prefix: "request-photos/maya_" });
  });
  it("hands a designer's finished designs to their customers", async () => {
    await deleteAccount("dee");
    expect(store.get("designs/made")).toMatchObject({ userId: "maya" });
    expect(store.has("designs/private") || store.has("designer_profiles/dee") || store.has("todos/t")).toBe(false);
    expect(store.has("design_requests/done/messages/m")).toBe(true);
  });
  it("never leaves a customer waiting for someone who is gone", async () => {
    store.set("design_requests/open", { userId: "maya", designerId: "dee", status: "in_progress" });
    await expect(deleteAccount("dee")).rejects.toBeInstanceOf(OpenRequestsError);
    expect(store.has("users/dee")).toBe(true);
    await deleteAccount("dee", { leaveOpen: true });
    expect(store.get("design_requests/open")).toMatchObject({ status: "declined" });
  });
  it("asks for a fresh sign-in, and keeps the last admins", async () => {
    const now = Date.now() / 1000;
    const call = (uid: string, auth_time: number) => { verifyIdToken.mockResolvedValue({ uid, auth_time }); return DELETE(new Request("http://x", { method: "DELETE", headers: { Authorization: "Bearer t" } })); };
    expect((await call("maya", now - 3600)).status).toBe(401);
    expect((await call("boss", now)).status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
    expect((await call("maya", now)).status).toBe(200);
  });
});

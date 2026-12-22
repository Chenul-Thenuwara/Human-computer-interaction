import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = { verifyIdToken: vi.fn(), updateUser: vi.fn(), revokeRefreshTokens: vi.fn(), deleteUser: vi.fn() };
const profiles: Record<string, { role: string; status?: string }> = {};
const update = vi.fn();
const remove = vi.fn();

vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => auth,
  getAdminDb: () => ({
    collection: () => ({
      doc: (uid: string) => ({
        get: async () => ({ data: () => profiles[uid] }),
        update: (data: unknown) => update(uid, data),
        delete: () => remove(uid),
      }),
    }),
  }),
}));

import { DELETE, PATCH } from "@/app/api/admin/users/[uid]/route";

const context = (uid: string) => ({ params: Promise.resolve({ uid }) });
const request = (method: string, token?: string, body?: unknown) =>
  new Request("http://localhost/api/admin/users/x", {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: body ? JSON.stringify(body) : undefined,
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  auth.verifyIdToken.mockImplementation(async (token: string) => {
    if (token === "bad") throw new Error("invalid");
    return { uid: token };
  });
  Object.assign(profiles, { boss: { role: "admin" }, fired: { role: "admin", status: "inactive" }, ann: { role: "user" } });
});

describe("admin user API", () => {
  it.each([[undefined, 401], ["bad", 401], ["ann", 403], ["fired", 403], ["nobody", 403]])(
    "refuses caller %s with %i and changes nothing",
    async (token, status) => {
      expect((await DELETE(request("DELETE", token), context("ann"))).status).toBe(status);
      expect((await PATCH(request("PATCH", token, { status: "inactive" }), context("ann"))).status).toBe(status);
      for (const change of [auth.deleteUser, auth.updateUser, update, remove]) expect(change).not.toHaveBeenCalled();
    },
  );

  it("disables the login and ends sessions when deactivating", async () => {
    expect((await PATCH(request("PATCH", "boss", { status: "inactive" }), context("ann"))).status).toBe(200);
    expect(update).toHaveBeenCalledWith("ann", { status: "inactive" });
    expect(auth.updateUser).toHaveBeenCalledWith("ann", { disabled: true });
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith("ann");
  });

  it("rejects other fields and changes to your own account", async () => {
    expect((await PATCH(request("PATCH", "boss", { role: "admin" }), context("ann"))).status).toBe(400);
    expect((await DELETE(request("DELETE", "boss"), context("boss"))).status).toBe(400);
  });

  it("deletes the login and profile, even if the login is already gone", async () => {
    auth.deleteUser.mockRejectedValue(Object.assign(new Error("gone"), { code: "auth/user-not-found" }));
    expect((await DELETE(request("DELETE", "boss"), context("ann"))).status).toBe(200);
    expect(remove).toHaveBeenCalledWith("ann");
  });
});

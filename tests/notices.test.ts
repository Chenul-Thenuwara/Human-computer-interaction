import { describe, expect, it, vi } from "vitest";
import type { DesignRequest } from "../src/types/design";

vi.mock("../src/lib/firebase", () => ({ db: {} }));
import { isUnseen, noticesFrom, timeAgo } from "../src/lib/notices";
const { parseStyles, toDesigner } = await import("../src/lib/designers");

const request = (more: Partial<DesignRequest>): DesignRequest => ({ id: "r", userId: "maya", designerId: "dee", customerName: "Maya", status: "pending", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-05T00:00:00.000Z", ...more });

describe("notifications", () => {
  it("tell each side only what the other one did", () => {
    expect(noticesFrom([request({})], "dee").map(({ text }) => text)).toEqual(["Maya asked you for a design"]);
    expect(noticesFrom([request({})], "maya")).toEqual([]);
    expect(noticesFrom([request({ status: "completed" })], "maya").map(({ text }) => text)).toEqual(["Your design is ready"]);
    expect(noticesFrom([request({ status: "completed" })], "dee")).toEqual([]);
  });
  it("go by when the status changed, not by later small changes", () => {
    const [notice] = noticesFrom([request({ status: "in_progress", statusAt: "2026-01-02T00:00:00.000Z" })], "maya", () => "Dee");
    expect(notice).toMatchObject({ text: "Dee started on your design", at: "2026-01-02T00:00:00.000Z" });
    expect(isUnseen(notice, "2026-01-03T00:00:00.000Z")).toBe(false);
    expect(isUnseen(notice, undefined)).toBe(true);
  });
  it("don't announce a change request twice, and put the newest first", () => {
    const at = "2026-01-09T00:00:00.000Z";
    const list = noticesFrom([request({}), request({ id: "c", status: "changes", statusAt: at, lastMessageAt: at, lastMessageBy: "maya" })], "dee");
    expect(list.map(({ id }) => id)).toEqual(["c-changes", "r-pending"]);
  });
  it("say how long ago something was", () => {
    const now = Date.parse("2026-01-10T12:00:00.000Z");
    expect(timeAgo("2026-01-10T11:59:40.000Z", now)).toBe("just now");
    expect(timeAgo("2026-01-10T09:30:00.000Z", now)).toMatch(/2/);
    expect(timeAgo("nonsense", now)).toBe("");
  });
});

describe("designers", () => {
  it("cleans up their styles", () => expect(parseStyles(" Modern, coastal ,, modern,a,b,c,d,e")).toEqual(["Modern", "coastal", "a", "b", "c", "d"]));
  it("falls back to their account, and never breaks on odd data", () => {
    expect(toDesigner("x", undefined, { displayName: "Dee" })).toMatchObject({ name: "Dee", available: true, styles: [] });
    expect(toDesigner("x", { name: 4, styles: "no", available: false })).toMatchObject({ name: "Designer", available: false, styles: [] });
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Design } from "../src/lib/design-context";
import type { DesignRequest } from "../src/types/design";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("../src/lib/firebase", () => ({ db: {} }));
const { byUrgency, canCancel, daysUntil, deadline, isCustomersRoom, isOpen, isSent, MAX_PHOTOS, pinChoices, requestRooms, statusLabel, urgency } = await import("../src/lib/requests");

const request = (more: Partial<DesignRequest> = {}): DesignRequest => ({ id: "r", userId: "u", designerId: "d", status: "in_progress", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "", ...more });
const today = new Date(2026, 0, 10, 23, 30);
const size = { width: 4, length: 3, height: 2.7, wallColor: "#fff", floorColor: "#fff" };

describe("deadlines", () => {
  it("counts whole days, whatever the time of day", () => {
    expect(daysUntil("2026-01-11", today)).toBe(1);
    expect(daysUntil("2026-01-10", today)).toBe(0);
    expect(daysUntil("2025-12-31", today)).toBe(-10);
  });
  it("uses the designer's promise before the customer's wish", () => {
    expect(deadline({ dueDate: "2026-02-01", neededBy: "2026-01-20" })).toBe("2026-02-01");
    expect(deadline({ dueDate: "", neededBy: "2026-01-20" })).toBe("2026-01-20");
    expect(deadline({ neededBy: "soon" })).toBeUndefined();
  });
  it("says when it is pressing, but only for open work", () => {
    expect(urgency(request({ dueDate: "2026-01-09" }), today)).toBe("1 day late");
    expect(urgency(request({ dueDate: "2026-01-10" }), today)).toBe("Due today");
    expect(urgency(request({ dueDate: "2026-03-01" }), today)).toBeNull();
    expect(urgency(request({ dueDate: "2026-01-09", status: "completed" }), today)).toBeNull();
  });
  it("puts the nearest deadline first, then changes, then the longest wait", () => {
    const list = [request({ id: "new", createdAt: "2026-01-05" }), request({ id: "old", createdAt: "2026-01-02" }), request({ id: "changes", status: "changes", createdAt: "2026-01-09" }), request({ id: "due", neededBy: "2026-02-01" })];
    expect(list.sort(byUrgency).map(({ id }) => id)).toEqual(["due", "changes", "old", "new"]);
  });
});

describe("where a request stands", () => {
  it("knows what is open, sent and closed", () => {
    expect((["pending", "in_progress", "changes"] as const).every(status => isOpen({ status }) && canCancel({ status }))).toBe(true);
    expect((["completed", "approved"] as const).every(status => isSent({ status }) && !canCancel({ status }))).toBe(true);
    expect((["declined", "cancelled"] as const).some(status => isOpen({ status }) || isSent({ status }))).toBe(false);
  });
  it("speaks to each side in its own words", () => {
    expect(statusLabel("pending", true)).toBe("New");
    expect(statusLabel("pending", false)).toBe("Waiting for the designer");
  });
  it("still reads requests with a single room", () => {
    expect(requestRooms({ room: size })).toHaveLength(1);
    expect(requestRooms({})).toEqual([]);
  });
});

it("numbers pieces with the same name, so a message points at one of them", () => {
  const chair = { type: "chair", name: "Chair", width: 1, depth: 1, height: 1, color: "#fff" };
  const [{ choices }] = pinChoices({ rooms: [{ id: "a", name: "Lounge", room: size, furniture: [{ ...chair, id: "1" }, { ...chair, id: "2" }, { ...chair, id: "3", name: "Lamp" }] }] });
  expect(choices.map(({ label }) => label)).toEqual(["Lounge", "Chair 1 (Lounge)", "Chair 2 (Lounge)", "Lamp (Lounge)"]);
});

it("protects only the rooms the customer sent", () => {
  const design: Pick<Design, "isLocked" | "customerRooms"> = { isLocked: true, customerRooms: ["a"] };
  expect(isCustomersRoom(design, "a")).toBe(true);
  expect(isCustomersRoom(design, "added")).toBe(false);
  expect(isCustomersRoom({ isLocked: true }, "a")).toBe(true);
  expect(isCustomersRoom({ customerRooms: ["a"] }, "a")).toBe(false);
});

it("allows as many photos as the security rules", () => {
  expect(readFileSync("firestore.rules", "utf8")).toContain(`'photos', []).size() <= ${MAX_PHOTOS}`);
});

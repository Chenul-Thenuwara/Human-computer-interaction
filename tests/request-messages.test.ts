import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {} }));

import type { Design } from "@/lib/design-context";
import { canAskForChanges } from "@/lib/requests";
import { hasNews, markSeen, MAX_MESSAGE } from "@/lib/request-messages";
import { entryToDesign, toShowcaseData } from "@/lib/showcase-data";
import type { DesignRequest } from "@/types/design";

const request: DesignRequest = { id: "r", userId: "maya", designerId: "dee", status: "completed", createdAt: "", updatedAt: "", lastMessageAt: "2026-01-01T10:00:00.000Z", lastMessageBy: "dee" };

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) });
});

describe("messages about a request", () => {
  it("points out what the other person wrote until it is read", () => {
    expect(hasNews(request, "maya")).toBe(true);
    expect(hasNews(request, "dee")).toBe(false);
    expect(hasNews({ id: "r" }, "maya")).toBe(false);
    markSeen("r", "other");
    expect(hasNews(request, "maya")).toBe(true);
    markSeen("r", "maya");
    expect(hasNews(request, "maya")).toBe(false);
    expect(hasNews({ ...request, lastMessageAt: "2999-01-01T10:00:00.000Z" }, "maya")).toBe(true);
  });

  it("lets only the customer ask for changes, and only to a finished design", () => {
    expect(canAskForChanges(request, "maya")).toBe(true);
    expect(canAskForChanges(request, "dee")).toBe(false);
    expect(canAskForChanges({ ...request, status: "changes" }, "maya")).toBe(false);
  });

  it("allows the same length as the security rules", () => {
    expect(readFileSync("firestore.rules", "utf8")).toContain(`request.resource.data.text.size() <= ${MAX_MESSAGE}`);
  });
});

it("never puts customer details behind a private link", () => {
  const room = { width: 4, length: 4, height: 2.7, wallColor: "#fff", floorColor: "#fff" };
  const design: Design = { id: "d", name: "Loft", customerName: "Maya Collins", specialNotes: "Alarm code", requestId: "r", rooms: [{ id: "a", name: "Lounge", room, furniture: [] }], createdAt: "", updatedAt: "" };
  const copy = JSON.stringify(entryToDesign({ ...toShowcaseData(design, design.name, "Dee"), id: "link" }));
  expect(copy).toContain("Loft");
  expect(copy).not.toMatch(/Maya|Alarm|requestId/);
});

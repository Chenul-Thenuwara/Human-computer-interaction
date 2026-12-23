import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Design } from "../src/lib/design-context";
import { GUEST, readDraft, unsavedDraft, writeDraft } from "../src/lib/design-draft";
import { isStored } from "../src/lib/use-autosave";

const design = (createdAt: string, updatedAt = createdAt) => ({ id: "d", name: "Home", customerName: "", rooms: [], createdAt, updatedAt }) as Design;

describe("a design made without an account", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
    vi.stubGlobal("window", {});
    vi.stubGlobal("sessionStorage", storage);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("goes to the person who signs in, as something that still has to be saved", () => {
    writeDraft({ uid: GUEST, design: design("1"), savedAt: "1" });
    expect(readDraft("maya")).toMatchObject({ uid: "maya", savedAt: null });
    expect(unsavedDraft("maya")?.name).toBe("Home");
    expect(readDraft(GUEST)?.savedAt).toBe("1");
  });

  it("never goes from one account to another", () => {
    writeDraft({ uid: "maya", design: design("1", "2"), savedAt: "1" });
    expect(readDraft("liam")).toBeNull();
    expect(readDraft(GUEST)).toBeNull();
  });
});

it("only saves by itself what has been saved before", () => {
  expect(isStored(design("1"), "1")).toBe(false);
  expect(isStored(design("1", "3"), null)).toBe(false);
  expect(isStored(design("1", "3"), "2")).toBe(true);
});

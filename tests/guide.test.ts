import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDE, searchGuide, topicsFor } from "../src/lib/guide";
import { placeCard, TOURS } from "../src/lib/tours";

const topics = GUIDE.flatMap(group => group.topics);
const texts = [
  ...topics.flatMap(topic => [...topic.steps, ...(topic.tips ?? [])]),
  ...Object.values(TOURS).flatMap(steps => steps.map(step => step.text)),
];

describe("guide", () => {
  it("has an address for every topic, and closes every bold word", () => {
    expect(new Set(topics.map(({ id }) => id)).size).toBe(topics.length);
    expect(texts.filter(text => text.split("**").length % 2 === 0)).toEqual([]);
  });

  it("finds topics by their words, also ones that aren't shown", () => {
    const found = (query: string) => searchGuide(query).flatMap(group => group.topics.map(({ id }) => id));
    expect(found("dwg")).toContain("import-plan");
    expect(found("FENCE gate")).toEqual(["garden"]);
    expect(found("zzz")).toEqual([]);
    expect(found("  ")).toHaveLength(topics.length);
  });

  it("has something to say on every screen", () => {
    for (const place of ["customer", "designer", "admin", "editor"] as const) expect(topicsFor(place).length).toBeGreaterThan(1);
  });

  it("only shows pictures that exist", () => {
    const files = [...readFileSync("src/lib/guide-pictures.ts", "utf8").matchAll(/docs\/screenshots\/[\w-]+\.webp/g)].map(([file]) => file);
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter(file => !existsSync(file))).toEqual([]);
  });
});

describe("tour card", () => {
  const screen = { width: 1200, height: 800 }, card = { width: 350, height: 200 };
  const inside = ({ left, top }: { left: number; top: number }, size = screen) => left >= 0 && top >= 0 && left + card.width <= size.width && top + card.height <= size.height;

  it("goes below, above or beside what it points at, without covering it", () => {
    expect(placeCard({ left: 500, top: 10, width: 200, height: 40 }, card, screen)).toEqual({ left: 425, top: 64 });
    expect(placeCard({ left: 500, top: 740, width: 200, height: 40 }, card, screen).top).toBe(526);
    expect(placeCard({ left: 0, top: 0, width: 320, height: 800 }, card, screen).left).toBe(334);
    expect(placeCard({ left: 880, top: 0, width: 320, height: 800 }, card, screen).left).toBe(516);
  });

  it("stays on the screen, whatever it points at", () => {
    const phone = { width: 375, height: 667 };
    for (const target of [null, { left: 0, top: 0, width: 375, height: 667 }, { left: 340, top: 640, width: 60, height: 60 }, { left: -50, top: -50, width: 20, height: 20 }])
      expect(inside(placeCard(target, card, phone), phone)).toBe(true);
  });
});

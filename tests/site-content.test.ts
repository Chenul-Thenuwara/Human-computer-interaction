import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/firebase", () => ({ db: {} }));
const { contentProblem, EMPTY_CONTENT, formatPrice, parseSiteContent, STARTER_CONTENT, withCategoryIds } = await import("../src/lib/site-content");

describe("parseSiteContent", () => {
  it("shows nothing when nothing is stored", () => {
    expect(EMPTY_CONTENT.stats).toEqual([]);
    expect(EMPTY_CONTENT.requestPrice).toBe("");
    expect(Object.values(EMPTY_CONTENT.images).every(url => url === "")).toBe(true);
  });
  it("drops malformed entries instead of failing", () => {
    const content = parseSiteContent({
      categories: [{ id: "sofa", label: "Sofas" }, { label: "No ID" }, null],
      wallColors: [{ name: "White", color: "#FFFFFF" }, { name: "Bad", color: "red;}" }],
      team: "nonsense",
      images: { contact: "https://evil.example/a.png", homeLeft: "https://images.unsplash.com/a" },
    });
    expect(content.categories).toEqual([{ id: "sofa", label: "Sofas" }]);
    expect(content.wallColors).toHaveLength(1);
    expect(content.team).toEqual([]);
    expect(content.images.contact).toBe("");
    expect(content.images.homeLeft).toBe("https://images.unsplash.com/a");
  });
});

it("gives new categories unique IDs and never changes existing ones", () => {
  expect(withCategoryIds([{ id: "sofa", label: "Couches" }, { id: "", label: "Sofa" }, { id: "", label: "TV Units!" }]).map(c => c.id))
    .toEqual(["sofa", "sofa-2", "tv-units"]);
});

it("explains problems before saving", () => {
  expect(contentProblem({ ...EMPTY_CONTENT, ...STARTER_CONTENT })).toBeNull();
  expect(contentProblem({ ...EMPTY_CONTENT, categories: [{ id: "a", label: "Beds" }, { id: "b", label: "beds " }] })).toContain("same name");
  expect(contentProblem({ ...EMPTY_CONTENT, contact: { ...EMPTY_CONTENT.contact, email: "nope" } })).toContain("email");
});

it("adds the currency only to plain numbers", () => {
  expect(formatPrice("45000", "LKR")).toBe("45,000 LKR");
  expect(formatPrice("120,000.50", "LKR")).toBe("120,000.5 LKR");
  expect(formatPrice("120,000 LKR", "USD")).toBe("120,000 LKR");
  expect(formatPrice("$99", "LKR")).toBe("$99");
  expect(formatPrice("45000", "")).toBe("45,000");
  expect(formatPrice(undefined, "LKR")).toBe("");
});

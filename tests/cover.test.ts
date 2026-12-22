import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COVER_SIZE, coverCrop, isCover, MAX_COVER } from "../src/lib/cover";
import type { Design } from "../src/lib/design-context";
import { toShowcaseData } from "../src/lib/showcase-data";

const picture = "data:image/jpeg;base64,/9j/4AAQ==";
const design = { id: "d", name: "Home", customerName: "Client", rooms: [], createdAt: "", updatedAt: "", cover: picture } as unknown as Design;

describe("design covers", () => {
  it("accepts only small pictures, never links", () => {
    expect(isCover(picture)).toBe(true);
    for (const bad of [undefined, "https://example.com/a.jpg", "data:image/svg+xml;base64,PHN2Zz4=", `${picture}" onload="x`, `data:image/jpeg;base64,${"A".repeat(MAX_COVER)}`]) expect(isCover(bad)).toBe(false);
  });

  it("goes into the shared copy only when it is valid", () => {
    expect(toShowcaseData(design, "Home", "Dee").cover).toBe(picture);
    expect("cover" in toShowcaseData({ ...design, cover: "https://example.com/track.gif" }, "Home", "Dee")).toBe(false);
  });

  it("matches the size the database rules allow", () => {
    expect(readFileSync("firestore.rules", "utf8")).toContain(`size() <= ${MAX_COVER}`);
  });

  it.each([[1600, 900], [400, 800], [3000, 500]])("cuts a cover out of the middle of %i × %i", (width, height) => {
    const crop = coverCrop(width, height);
    expect(crop.width / crop.height).toBeCloseTo(COVER_SIZE.width / COVER_SIZE.height);
    expect(crop.x).toBeGreaterThanOrEqual(0);
    expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.x * 2 + crop.width).toBeCloseTo(width);
  });
});

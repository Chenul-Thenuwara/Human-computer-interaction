import { describe, expect, it } from "vitest";
import { availability, categoriesIn, findAlternatives, toPlacedItem, uploadProblem } from "../src/lib/catalog";
import { shadeColor } from "../src/lib/color";
import type { Design, FurnitureItem } from "../src/lib/design-context";
import { snapToGrid } from "../src/lib/geometry";
import { toShowcaseData } from "../src/lib/showcase-data";

const sofa = (id: string, width: number, extra: Partial<FurnitureItem> = {}): FurnitureItem =>
  ({ id, type: "sofa", name: `Sofa ${id}`, width, depth: 1, height: 1, color: "#808080", ...extra });

describe("snapToGrid", () => {
  it("rounds to the nearest half metre", () => {
    expect(snapToGrid({ x: 1.24, y: 1.26 })).toEqual({ x: 1, y: 1.5 });
  });
});

describe("shadeColor", () => {
  it("darkens, lightens and leaves unshaded colours alone", () => {
    expect(shadeColor("#808080", -0.5)).toBe("#404040");
    expect(shadeColor("#808080", 0.5)).toBe("#c0c0c0");
    expect(shadeColor("#808080")).toBe("#808080");
    expect(shadeColor("#102030", -5)).toBe("#000000");
    expect(shadeColor("red", 0.5)).toBe("red");
  });
});

describe("stock", () => {
  const catalog = [sofa("a", 2, { inStock: false }), sofa("b", 3), sofa("c", 2.1), sofa("d", 2, { inStock: false }),
    { ...sofa("e", 2), type: "chair" as const }];
  const placed = toPlacedItem(catalog[0], "placed-1", { x: 1, y: 1 });

  it("keeps a link to the catalogue but not a copy of the stock level", () => {
    expect(placed).toMatchObject({ id: "placed-1", catalogId: "a" });
    expect(placed).not.toHaveProperty("inStock");
  });
  it("looks stock up live, and by name for older designs", () => {
    expect(availability(placed, catalog)).toBe("out-of-stock");
    expect(availability({ ...placed, catalogId: undefined }, catalog)).toBe("out-of-stock");
    expect(availability(placed, catalog.slice(1))).toBe("removed");
    expect(availability(placed, [])).toBe("available");
  });
  it("offers in-stock items of the same type, closest in size first", () => {
    expect(findAlternatives(placed, catalog).map(i => i.id)).toEqual(["c", "b"]);
  });
  it("counts categories in display order", () => {
    expect(categoriesIn([...catalog].reverse(), [{ id: "sofa", label: "Sofas" }])).toEqual([
      { type: "sofa", label: "Sofas", count: 4 }, { type: "chair", label: "Chair", count: 1 },
    ]);
  });
});

describe("uploadProblem", () => {
  const MB = 1024 * 1024;
  it("accepts files within the limits", () => {
    expect(uploadProblem({ name: "Sofa.GLB", size: 20 * MB, type: "" }, "glb")).toBeNull();
    expect(uploadProblem({ name: "a.png", size: MB, type: "image/png" }, "image")).toBeNull();
  });
  it("rejects oversized, empty and wrong files", () => {
    expect(uploadProblem({ name: "a.glb", size: 104 * MB, type: "" }, "glb")).toContain("104.0 MB");
    expect(uploadProblem({ name: "a.glb", size: 0, type: "" }, "glb")).toContain("empty");
    expect(uploadProblem({ name: "a.obj", size: 1, type: "" }, "glb")).toContain(".glb");
    expect(uploadProblem({ name: "a.pdf", size: 1, type: "application/pdf" }, "image")).toContain("image");
  });
});

describe("toShowcaseData", () => {
  it("leaves out client details and links to outside files", () => {
    const design: Design = {
      id: "1", name: "Private", customerName: "Client Name", specialNotes: "Secret note", requestId: "r1",
      createdAt: "", updatedAt: "",
      rooms: [{
        id: "r", name: "Lounge", room: { width: 5, length: 4, height: 3, wallColor: "#fff", floorColor: "#fff" },
        furniture: [sofa("a", 2, { modelUrl: "https://evil.example/x.glb", imageUrl: "//evil.example/x.png" }),
          sofa("b", 2, { modelUrl: "furniture/models/b.glb" })],
      }],
    };
    const data = toShowcaseData(design, " Cosy lounge ", "Dee");
    expect(Object.keys(data).sort()).toEqual(["designerName", "rooms", "sharedAt", "title"]);
    expect(data.title).toBe("Cosy lounge");
    expect(JSON.stringify(data)).not.toMatch(/Client Name|Secret note|evil/);
    expect(data.rooms[0].furniture[1].modelUrl).toBe("furniture/models/b.glb");
  });
});

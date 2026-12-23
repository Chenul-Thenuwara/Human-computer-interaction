import { describe, expect, it } from "vitest";
import type { Design, FurnitureItem } from "../src/lib/design-context";
import { drawingScale, labelSpot, spreadMarks } from "../src/lib/plan-scale";
import { estimateHome, estimatePiece, formatEstimate, formatRange, moneyOf, priceAmount, roundEstimate } from "../src/lib/estimate";

const piece = (id: string, more: Partial<FurnitureItem> = {}): FurnitureItem => ({ id, catalogId: "sofa1", type: "sofa", name: "Oak sofa", width: 2, depth: 0.9, height: 0.8, color: "#aa0000", price: "100,000", position: { x: 1, y: 1 }, ...more });
const room = (name: string, furniture: FurnitureItem[], level = 0) => ({ id: name, name, room: { width: 4, length: 5, height: 2.7, wallColor: "#fff", floorColor: "#fff", features: [], level }, furniture });
const design = (...rooms: ReturnType<typeof room>[]) => ({ rooms }) as unknown as Design;
const rupees = moneyOf({ currency: "LKR", estimates: { rate: 300, building: 200000 } });

describe("cost estimate", () => {
  it("counts equal pieces together and uses the admin's own figure", () => {
    const { rows, furniture, numbers } = estimateHome(design(room("Lounge", [piece("a"), piece("b")]), room("Hall", [piece("c")])), rupees);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ number: 1, count: 3, rooms: ["Lounge", "Hall"], amount: 300000 });
    expect(furniture).toBe(300000);
    expect([...numbers]).toEqual([["a", 1], ["b", 1], ["c", 1]]);
  });

  it("keeps different sizes and colours apart", () => {
    expect(estimateHome(design(room("Lounge", [piece("a"), piece("b", { width: 1.5 }), piece("c", { color: "#00aa00" })])), rupees).rows).toHaveLength(3);
  });

  it("gives every piece a typical price that grows with its size", () => {
    const small = estimatePiece(piece("a", { price: "", width: 1.4 }), rupees), large = estimatePiece(piece("a", { price: "", width: 2.8 }), rupees);
    expect(small).toBeGreaterThan(300 * 300);
    expect(large).toBeGreaterThan(small);
    expect(large).toBeLessThan(small * 2);
    expect(estimatePiece(piece("a", { price: "", type: "something-new" }), rupees)).toBeGreaterThan(0);
  });

  it("adds the garden and the building", () => {
    const outdoor = [
      { id: "g", kind: "ground", surface: "paving", name: "Patio", color: "", x: 0, z: 0, width: 5, length: 4 },
      { id: "l", kind: "ground", surface: "water", name: "Lake", color: "", x: 0, z: 0, width: 40, length: 40 },
      { ...piece("c", { name: "Tabby cat", type: "pet" }), kind: "model", x: 0, z: 0 },
    ] as unknown as Design["outdoor"];
    const home = estimateHome({ ...design(room("Lounge", [piece("a")]), room("Bedroom", [], 1)), outdoor }, rupees);
    expect(home).toMatchObject({ furniture: 100000, garden: 20 * 60 * 300, area: 40, building: 40 * 200000 });
    expect(home.total).toBe(home.furniture + home.garden + home.building);
    expect(home.rows.map(row => row.rooms[0])).toEqual(["Lounge, ground floor"]);
  });

  it("stays in US dollars until the admin says what the currency is worth", () => {
    expect(moneyOf({ currency: "LKR", estimates: { rate: 0, building: 5 } })).toEqual({ currency: "US$", rate: 1, building: 1000 });
    expect(estimatePiece(piece("a", { price: "100,000 LKR" }), moneyOf({ currency: "", estimates: { rate: 0, building: 0 } }))).toBeLessThan(2000);
  });

  it("never looks more exact than it is", () => {
    expect([287430, 95, 1234, 0].map(roundEstimate)).toEqual([290000, 95, 1200, 0]);
    expect(formatEstimate(287430, rupees)).toBe("About 290,000 LKR");
    expect(formatRange(10e6, rupees)).toBe("7.5 – 13 million LKR");
    expect(formatRange(0, rupees)).toBe("0 LKR");
  });

  it("reads prices with and without the currency", () => {
    expect(["129,000", "LKR 129,000", "129000.50 LKR", "$12", "", "Ask us"].map(price => priceAmount(price, "LKR"))).toEqual([129000, 129000, 129000.5, null, null, null]);
  });
});

it("picks the largest usual scale that fits on A4", () => {
  expect([drawingScale(4, 4), drawingScale(9, 11), drawingScale(17, 20), drawingScale(5000, 1)]).toEqual([25, 50, 100, 2000]);
});

it("moves numbers and room names off each other", () => {
  const marks = spreadMarks([{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 3, y: 1 }], 0.3);
  expect(marks.map(({ x }) => x)).toEqual([1, 1.3, 3]);
  const spot = labelSpot([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }], [{ x: 2, y: 2 }], { x: 0.8, y: 0.4 });
  expect(Math.abs(spot.x - 2) >= 0.8 || Math.abs(spot.y - 2) >= 0.4).toBe(true);
});

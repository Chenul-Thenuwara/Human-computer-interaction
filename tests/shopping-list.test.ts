import { describe, expect, it } from "vitest";
import type { Design, FurnitureItem } from "../src/lib/design-context";
import { drawingScale, labelSpot, spreadMarks } from "../src/lib/plan-scale";
import { priceAmount, shoppingList } from "../src/lib/shopping-list";

const piece = (id: string, more: Partial<FurnitureItem> = {}): FurnitureItem => ({ id, catalogId: "sofa1", type: "sofa", name: "Oak sofa", width: 2, depth: 0.9, height: 0.8, color: "#aa0000", price: "100,000", position: { x: 1, y: 1 }, ...more });
const room = (name: string, furniture: FurnitureItem[], level = 0) => ({ id: name, name, room: { width: 4, length: 4, height: 2.7, wallColor: "#fff", floorColor: "#fff", shape: "rectangle", features: [], level }, furniture });
const design = (...rooms: ReturnType<typeof room>[]) => ({ rooms }) as unknown as Design;
const shop = [{ ...piece("sofa1"), catalogId: undefined, price: "120,000", inStock: false }] as FurnitureItem[];

describe("shopping list", () => {
  it("counts equal pieces together and uses today's price and stock", () => {
    const { rows, total, numbers } = shoppingList(design(room("Lounge", [piece("a"), piece("b")]), room("Hall", [piece("c")])), shop, "LKR");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ number: 1, count: 3, rooms: ["Lounge", "Hall"], amount: 360000, stock: "out-of-stock" });
    expect(total).toBe(360000);
    expect([...numbers]).toEqual([["a", 1], ["b", 1], ["c", 1]]);
  });

  it("keeps different sizes and colours apart", () => {
    expect(shoppingList(design(room("Lounge", [piece("a"), piece("b", { width: 1.5 }), piece("c", { color: "#00aa00" })])), shop, "LKR").rows).toHaveLength(3);
  });

  it("leaves built-in pieces and foreign prices out of the total, and says how many", () => {
    const list = shoppingList(design(room("Lounge", [piece("a"), piece("b", { catalogId: "library:x", name: "Lamp", price: undefined }), piece("c", { catalogId: undefined, name: "Rug", price: "$40" })])), shop, "LKR");
    expect(list.total).toBe(120000);
    expect(list.unpriced).toBe(2);
    expect(list.rows[1].stock).toBe("not-sold");
  });

  it("lists garden furniture but not the cat, and names the floor when there are several", () => {
    const list = shoppingList({ ...design(room("Lounge", [piece("a")]), room("Bedroom", [piece("b", { width: 1 })], 1)), outdoor: [{ ...piece("g", { name: "Bench", catalogId: "library:b" }), kind: "model", x: 0, z: 0 }, { ...piece("c", { name: "Tabby cat", type: "pet" }), kind: "model", x: 0, z: 0 }] } as unknown as Design, shop, "LKR");
    expect(list.rows.map(row => row.rooms[0])).toEqual(["Lounge, ground floor", "Bedroom, floor 1", "Garden"]);
  });

  it("reads prices with and without the shop's currency", () => {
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

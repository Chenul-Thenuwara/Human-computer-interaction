import { expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { FurnitureItem, Room } from "../src/lib/design-context";
import { fromLibrary, searchItems, type LibraryFile } from "../src/lib/library";
import { MATERIALS } from "../src/lib/materials";
import { moveItem, settle } from "../src/lib/placement";

const room = { width: 5, length: 4, height: 2.7 } as Room;
const item = (id: string, type: string, more: Partial<FurnitureItem> = {}): FurnitureItem => ({ id, type, name: id, width: 1, depth: 0.6, height: 0.75, color: "#ffffff", ...more });

it("hangs wall items on the nearest wall, facing the room", () => {
  const picture = item("p", "wall-art", { mount: "wall", depth: 0.04 });
  expect(settle(picture, { x: 4.8, y: 2 }, room, [])).toMatchObject({ rotation: 90, position: { x: expect.closeTo(4.98), y: 2 } });
  expect(settle(picture, { x: 2, y: 0.3 }, room, [])).toMatchObject({ rotation: 0, position: { x: 2, y: 0.02 } });
});

it("puts small items on furniture and carries them along", () => {
  const table = item("t", "dining-table", { position: { x: 2, y: 2 } });
  const lamp = item("l", "table-lamp", { mount: "top", width: 0.3, depth: 0.3 });
  const placed = { ...lamp, ...settle(lamp, { x: 2.2, y: 2 }, room, [table]) };
  expect(placed.elevation).toBe(0.75);
  expect(settle(lamp, { x: 4, y: 3.5 }, room, [table]).elevation).toBe(0);
  const moved = moveItem([table, placed], "t", { x: 3, y: 2 }, room);
  expect(moved[1].position!.x).toBeCloseTo(3.2);
});

it("ships a complete library", () => {
  const { categories, items } = JSON.parse(readFileSync("public/library/catalog.json", "utf8")) as LibraryFile;
  expect(items.length).toBeGreaterThan(1000);
  expect(new Set(items.map(row => row[0])).size).toBe(items.length);
  const types = new Set(categories.map(category => category.id));
  // Listing each folder once is far quicker than asking about thousands of files
  const models = new Set(readdirSync("public/library/models")), thumbs = new Set(readdirSync("public/library/thumbs"));
  for (const row of items) {
    expect(types.has(row[2]), row[1]).toBe(true);
    expect(Math.min(row[3], row[4], row[5]), row[1]).toBeGreaterThan(0);
    expect(models.has(`${row[0]}.glb`) && thumbs.has(`${row[0]}.webp`), row[0]).toBe(true);
  }
  const found = searchItems(items.map(fromLibrary), "leather sofa", type => type);
  expect(found.length).toBeGreaterThan(3);
  for (const id of Object.keys(MATERIALS)) for (const part of ["", "_n", "_r", "_t"]) expect(existsSync(`public/library/materials/${id}${part}.webp`), id + part).toBe(true);
});

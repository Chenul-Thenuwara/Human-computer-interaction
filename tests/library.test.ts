import { expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { exampleImage, type Example } from "../src/lib/examples";
import { forBrowsing, fromLibrary, groupOf, type LibraryFile } from "../src/lib/library";

const file = JSON.parse(readFileSync("public/library/catalog.json", "utf8")) as LibraryFile;
const items = file.items.map(fromLibrary);

it("offers every built-in model once, never with a repeated picture", () => {
  const shown = forBrowsing(items);
  const pictures = shown.map(item => createHash("md5").update(readFileSync(`public${item.imageUrl}`)).digest("hex"));
  expect(new Set(pictures).size).toBe(shown.length);
  // Only the few lookalikes are left out
  expect(new Set(items.map(item => item.id)).size - shown.length).toBeLessThan(10);
  expect(new Set(shown.slice(0, 20).map(item => item.type)).size).toBe(20);
});

it("has no names that stop halfway", () => {
  expect(items.map(({ name }) => name.split(",")[0]).filter(name => /\b(of|with|and|the|for|to|by|or)$/i.test(name))).toEqual([]);
});

it("puts items in the right part of the collection", () => {
  const outside = new Set(file.categories.filter(category => category.outside).map(({ id }) => id));
  const group = (type: string) => groupOf({ id: "library:x", type }, outside);
  expect([group("sofa"), group("vase"), group("statue"), group("table-lamp"), group("tree"), group("gym")]).toEqual(["furniture", "ornaments", "ornaments", "lighting", "garden", "other"]);
  expect(groupOf({ id: "abc", type: "sofa" }, outside)).toBe("store");
});

it("has a picture for every example home", () => {
  const examples = JSON.parse(readFileSync("public/library/examples/index.json", "utf8")) as Example[];
  for (const { id } of examples) expect(existsSync(`public${exampleImage(id)}`), id).toBe(true);
});

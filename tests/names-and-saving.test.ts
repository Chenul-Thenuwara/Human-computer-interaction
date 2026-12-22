import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pageAfterSignIn, signInAddress } from "../src/lib/after-sign-in";
import { MAX_STORED_SIZE, storedSize } from "../src/lib/firestore-data";

const read = (file: string) => JSON.parse(readFileSync(`public/library/${file}`, "utf8"));

describe("furniture names", () => {
  it("start with a letter or number and never with a shop's brand", () => {
    const names: string[] = read("catalog.json").items.map((item: unknown[]) => item[1]);
    expect(names.filter(name => !/^[\p{Lu}\d“'(]/u.test(name) || /\bamazon\b/i.test(name))).toEqual([]);
  });
});

describe("saving", () => {
  it("counts sizes the way Firestore does", () => {
    expect(storedSize("abc")).toBe(4);
    expect(storedSize({ a: 1, b: [true, null] })).toBe(32 + 2 + 8 + 2 + 2);
    expect(storedSize("é")).toBe(3);
  });
  it("has room for every example home, with a cover picture", () => {
    for (const file of readdirSync("public/library/examples").filter(name => name.endsWith(".json") && name !== "index.json"))
      expect(storedSize(read(`examples/${file}`)) + 200_000, file).toBeLessThan(MAX_STORED_SIZE);
  });
});

describe("the page after signing in", () => {
  it("is where the person was going", () => {
    const address = signInAddress("/design/new?example=lake-cabin");
    expect(pageAfterSignIn(address.slice(address.indexOf("?")))).toBe("/design/new?example=lake-cabin");
  });
  it("is never another website", () => {
    for (const bad of ["https://example.com", "//example.com", "/\\example.com", "javascript:alert(1)", ""]) expect(pageAfterSignIn(`?next=${encodeURIComponent(bad)}`)).toBeNull();
    expect(pageAfterSignIn("")).toBeNull();
  });
});

import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { modelFile } from "../src/lib/fine-models";
import fine from "../src/lib/fine-models.json";
import { croppedPhoto } from "../src/lib/photo-sizes";

describe("sharper files for big screens", () => {
  const usual = `/library/models/${fine[0]}.glb`;

  it("has a file for every model on the list, and no others", () => {
    expect(readdirSync("public/library/models-4k").sort()).toEqual(fine.map(id => `${id}.glb`).sort());
  });
  it("only sends them to big screens", () => {
    expect(modelFile(usual, true)).toBe(`/library/models-4k/${fine[0]}.glb`);
    expect(modelFile(usual, false)).toBe(usual);
    expect(modelFile(usual)).toBe(usual);
  });
  it("leaves other models alone", () => {
    expect(modelFile("/library/models/not-listed.glb", true)).toBe("/library/models/not-listed.glb");
    expect(modelFile("https://example.com/chair.glb", true)).toBe("https://example.com/chair.glb");
  });
  it("asks for a wide enough copy of a cropped photo", () => expect(croppedPhoto("20rem", "26rem")).toBe("max(20rem, calc(26rem * 1.78))"));
});

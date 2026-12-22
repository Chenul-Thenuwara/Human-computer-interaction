import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Design } from "../src/lib/design-context";
import { MATERIALS } from "../src/lib/materials";
import { normalizeDesign } from "../src/lib/normalize-design";

const read = (file: string) => JSON.parse(readFileSync(`public/library/examples/${file}.json`, "utf8"));
const examples: { id: string; name: string; about: string }[] = read("index");

describe.each(examples)("example: $name", ({ id }) => {
  const example: Design = { ...read(id), id, customerName: "", createdAt: "", updatedAt: "" };

  it("has a picture and rooms", () => {
    expect(existsSync(`public/library/examples/${id}.webp`)).toBe(true);
    expect(example.rooms.length).toBeGreaterThan(0);
  });

  it("only uses models and surfaces that come with the app", () => {
    const models = [...example.rooms.flatMap(room => room.furniture), ...(example.outdoor ?? []).filter(item => item.kind === "model")].map(item => item.modelUrl);
    expect(models.filter(url => !url || !existsSync(`public${url}`))).toEqual([]);
    const surfaces = example.rooms.flatMap(({ room }) => [room.floorMaterial, room.wallMaterial, room.facadeMaterial, ...Object.values(room.wallMaterials ?? {})]).filter(Boolean);
    expect(surfaces.filter(surface => !(surface! in MATERIALS))).toEqual([]);
  });

  it("keeps everything where it was placed when opened", () => {
    const opened = normalizeDesign(example);
    expect(opened.rooms.map(room => room.furniture.length)).toEqual(example.rooms.map(room => room.furniture.length));
    expect(new Set([...opened.rooms.map(r => r.id), ...(opened.outdoor ?? []).map(o => o.id)]).size).toBe(opened.rooms.length + (opened.outdoor?.length ?? 0));
  });
});

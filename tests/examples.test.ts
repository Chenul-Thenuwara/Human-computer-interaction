import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Design } from "../src/lib/design-context";
import { rotatedFootprint } from "../src/lib/geometry";
import { levelOf } from "../src/lib/levels";
import { MATERIALS } from "../src/lib/materials";
import { normalizeDesign } from "../src/lib/normalize-design";
import { convexPieces, overlapArea, rectCorners, signedArea } from "../src/lib/polygon";
import { roomOutline } from "../src/lib/shape";
import { planLine } from "../src/lib/walls";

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

  it("has no furniture through walls or in doorways", () => {
    const faults = example.rooms.flatMap(({ name, room, furniture }) => furniture.filter(item => item.position && item.type !== "rug" && (!item.mount || item.mount === "floor")).flatMap(item => {
      const size = rotatedFootprint(item, item.rotation);
      const { x, y } = item.position!;
      const box = rectCorners({ x: x - size.width / 2 + 0.05, z: y - size.depth / 2 + 0.05, width: size.width - 0.1, length: size.depth - 0.1 });
      const outside = overlapArea([box], convexPieces(roomOutline(room))) < overlapArea([box], [box]) - 0.01;
      const doorway = example.rooms.filter(other => levelOf(other.room) === levelOf(room)).flatMap(other => (other.room.features ?? []).filter(feature => feature.type !== "window").map(feature => {
        const line = planLine(other.room, feature.wall);
        const at = (along: number, across: number) => ({ x: line.x + line.dir.x * along + line.normal.x * across - (room.position?.x ?? 0), y: line.y + line.dir.y * along + line.normal.y * across - (room.position?.z ?? 0) });
        const [from, to] = [feature.position - feature.width / 2 + 0.1, feature.position + feature.width / 2 - 0.1];
        const zone = [at(from, -0.4), at(to, -0.4), at(to, 0.4), at(from, 0.4)];
        return signedArea(zone) > 0 ? zone : zone.reverse();
      })).some(zone => overlapArea([box], [zone]) > 0.01);
      return outside || doorway ? [`${levelOf(room)} ${name}: ${item.name} ${outside ? "through a wall" : "in a doorway"}`] : [];
    }));
    expect(faults).toEqual([]);
  });

  it("keeps everything where it was placed when opened", () => {
    const opened = normalizeDesign(example);
    expect(opened.rooms.map(room => room.furniture.length)).toEqual(example.rooms.map(room => room.furniture.length));
    expect(new Set([...opened.rooms.map(r => r.id), ...(opened.outdoor ?? []).map(o => o.id)]).size).toBe(opened.rooms.length + (opened.outdoor?.length ?? 0));
  });
});

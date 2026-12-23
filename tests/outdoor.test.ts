import { describe, expect, it } from "vitest";
import { barrierLength, barrierSpans, createModel, createOutdoor, dragOutdoor, encloseWith, gripsOf, hitOutdoor, isLamp, itemBox, OUTDOOR_LIBRARY, resizeBarrier, resizeModel, turnOutdoor, type Barrier, type Ground } from "../src/lib/outdoor";

const drive: Ground = { id: "g", kind: "ground", name: "Driveway", surface: "asphalt", color: "#444444", x: 0, z: 0, width: 3, length: 6 };
const fence: Barrier = { id: "b", kind: "barrier", name: "Fence", style: "picket", color: "#ffffff", height: 1, x1: 0, z1: 0, x2: 10, z2: 0, gates: [] };

it("adds every library item clear of the house", () => {
  const house = { left: 0, top: 0, right: 5, bottom: 4 };
  for (const item of OUTDOOR_LIBRARY.flatMap(group => [...group.items])) {
    const made = createOutdoor(item, "1", house);
    expect(made.kind === "barrier" ? made.z1 : made.z).toBeGreaterThan(4);
  }
});

describe("dragOutdoor", () => {
  it("resizes from a corner without turning inside out", () => {
    expect(dragOutdoor(drive, "se", { x: 4, y: 8 })).toMatchObject({ x: 0, z: 0, width: 4, length: 8 });
    expect(dragOutdoor(drive, "nw", { x: 9, y: 9 })).toMatchObject({ width: 0.5, length: 0.5, x: 2.5, z: 5.5 });
  });
  it("moves both ends of a fence together, or one on its own", () => {
    expect(dragOutdoor(fence, "move", { x: 1, y: 2 })).toMatchObject({ x1: 1, z1: 2, x2: 11, z2: 2 });
    expect(dragOutdoor(fence, "end", { x: 0, y: 5 })).toMatchObject({ x1: 0, x2: 0, z2: 5 });
    expect(dragOutdoor(fence, "end", { x: 0, y: 0 })).toEqual(fence);
  });
});

it("picks handles first, then fences, then the ground below", () => {
  expect(hitOutdoor([drive, fence], { x: 1, y: 0.1 }, null)).toMatchObject({ item: { id: "b" }, grip: "move" });
  expect(hitOutdoor([drive, fence], { x: 1, y: 3 }, null)).toMatchObject({ item: { id: "g" }, grip: "move" });
  expect(hitOutdoor([drive, fence], { x: 3, y: 6 }, "g")).toMatchObject({ grip: "se" });
  expect(hitOutdoor([drive, fence], { x: 9, y: 9 }, null)).toBeNull();
});

it("leaves gaps for gates and skips overlapping ones", () => {
  const gates = [{ id: "2", style: "single" as const, position: 5.5, width: 1 }, { id: "1", style: "double" as const, position: 4, width: 3 }];
  const { solid, gates: placed } = barrierSpans({ ...fence, gates });
  expect(solid).toEqual([{ start: 0, end: 2.5 }, { start: 5.5, end: 10 }]);
  expect(placed.map(span => span.gate.id)).toEqual(["1"]);
});

it("turns, resizes and encloses", () => {
  expect(turnOutdoor(drive)).toMatchObject({ x: -1.5, z: 1.5, width: 6, length: 3 });
  expect(barrierLength(turnOutdoor(fence) as Barrier)).toBeCloseTo(10);
  expect(resizeBarrier(fence, 4)).toMatchObject({ x2: 4, z2: 0 });
  let id = 0;
  const sides = encloseWith("wall", { left: 0, top: 0, right: 8, bottom: 6 }, () => String(id++));
  expect(sides.map(barrierLength)).toEqual([8, 6, 6, 8]);
  expect(sides.flatMap(side => side.gates)).toHaveLength(1);
});

describe("a model from the library", () => {
  const car = createModel({ id: "library:car", type: "car", name: "Car", width: 2, depth: 4, height: 1.5, color: "#aa0000", estimate: 1, position: { x: 1, y: 1 } }, "m", { x: 10, y: 5 });

  it("keeps what is needed to show it, and nothing empty", () => {
    expect(car).toEqual({ kind: "model", id: "m", catalogId: "library:car", name: "Car", type: "car", color: "#aa0000", width: 2, depth: 4, height: 1.5, x: 10, z: 5, rotation: 0 });
  });

  it("is found, moved and turned on the plan", () => {
    expect(hitOutdoor([drive, car], { x: 10.9, y: 6.9 }, null)?.item.id).toBe("m");
    expect(hitOutdoor([car], { x: 12, y: 5 }, null)).toBeNull();
    expect(dragOutdoor(car, "move", { x: 1, y: 2 })).toMatchObject({ x: 1, z: 2 });
    const turned = turnOutdoor(car);
    expect(turned).toMatchObject({ rotation: 90 });
    expect(itemBox(turned)).toEqual({ left: 8, top: 4, right: 12, bottom: 6 });
  });

  it("points its turning handle where it is dragged", () => {
    const [handle] = gripsOf(car);
    expect(handle.y).toBeLessThan(5 - 2);
    expect(hitOutdoor([car], handle, "m")?.grip).toBe("turn");
    expect(dragOutdoor(car, "turn", { x: 20, y: 5.1 })).toMatchObject({ rotation: 90, x: 10, z: 5 });
  });

  it("keeps its shape when resized", () => {
    expect(resizeModel(car, 3)).toMatchObject({ width: 4, depth: 8, height: 3 });
  });

  it("knows which models shine", () => {
    expect(["Old street lamp", "Town lamp post", "Traffic cone"].map(name => isLamp({ type: "street", name }))).toEqual([true, true, false]);
  });
});

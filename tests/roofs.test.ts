import { describe, expect, it } from "vitest";
import { buildRoof, ROOF_STYLES, type RoofStyle } from "../src/lib/roofs";

const tops = (faces: number[][][]) => Math.max(...faces.flat().map(p => p[1]));

describe("buildRoof", () => {
  it("covers the whole house with every style", () => {
    for (const style of Object.keys(ROOF_STYLES) as RoofStyle[]) {
      const { covering } = buildRoof({ style, overhang: 0.2 }, 8, 5);
      if (style === "none") { expect(covering).toEqual([]); continue; }
      const xs = covering.flat().map(p => p[0]);
      const zs = covering.flat().map(p => p[2]);
      expect([style, Math.min(...xs), Math.max(...xs)]).toEqual([style, expect.closeTo(-4.2), expect.closeTo(4.2)]);
      expect([style, Math.min(...zs), Math.max(...zs)]).toEqual([style, expect.closeTo(-2.7), expect.closeTo(2.7)]);
      expect(covering.flat(2).every(Number.isFinite)).toBe(true);
    }
  });

  it("uses the pitch for the ridge height", () => {
    expect(tops(buildRoof({ style: "gable", pitch: 45 }, 8, 4).covering)).toBeCloseTo(2);
    expect(tops(buildRoof({ style: "hip", pitch: 45 }, 4, 8).covering)).toBeCloseTo(2);
    expect(tops(buildRoof({ style: "shed", pitch: 45, overhang: 0 }, 8, 4).covering)).toBeCloseTo(4);
  });

  it("turns the ridge, and stops at a joining room", () => {
    expect(tops(buildRoof({ style: "gable", pitch: 45, turn: 1 }, 8, 4).covering)).toBeCloseTo(4);
    const { covering } = buildRoof({ style: "hip", overhang: 0.5 }, 8, 4, { right: 0 });
    expect(Math.max(...covering.flat().map(p => p[0]))).toBeCloseTo(4);
    expect(Math.min(...covering.flat().map(p => p[0]))).toBeCloseTo(-4.5);
  });

  it("closes the ends under the slopes", () => {
    expect(buildRoof({ style: "gable" }, 8, 4).walls).toHaveLength(4);
    expect(buildRoof({ style: "shed" }, 8, 4).walls).toHaveLength(3);
    expect(buildRoof({ style: "hip" }, 8, 4).walls).toHaveLength(0);
  });
});

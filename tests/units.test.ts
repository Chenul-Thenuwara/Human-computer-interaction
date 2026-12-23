import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../src/lib/auth-context", () => ({ useAuth: () => ({ user: null }) }));
import { formatArea, formatLength, formatSize, parseLength } from "../src/lib/units";
import { mergeSettings } from "../src/lib/user-settings";

describe("sizes", () => {
  it("are written in metres or in feet and inches", () => {
    expect(formatLength(3.5, "metric")).toBe("3.50 m");
    expect(formatLength(0.15, "metric", { small: true })).toBe("15 cm");
    expect(formatLength(3.5052, "imperial")).toBe("11′ 6″");
    // Never 5′ 12″
    expect(formatLength(1.8287, "imperial")).toBe("6′ 0″");
    expect(formatLength(0.15, "imperial", { small: true })).toBe("5.9″");
    expect(formatSize([2, 0.9], "metric")).toBe("2 × 0.9 m");
    expect(formatArea(20, "imperial")).toBe("215 ft²");
  });
  it.each([
    ["3.5", "metric", 3.5], ["3,5 m", "metric", 3.5], ["350 cm", "metric", 3.5], ["-1", "metric", -1], ["11' 6\"", "imperial", 3.5052], ["11 ft 6 in", "imperial", 3.5052], ["11′ 6″", "imperial", 3.5052],
    ["10", "imperial", 3.048], ["6 in", "imperial", 0.1524], ["3 m", "imperial", 3], ["11' 6", "metric", 3.5052],
  ] as const)("reads %s (%s)", (text, units, metres) => expect(parseLength(text, units)).toBeCloseTo(metres, 6));
  it("reads small ones in centimetres or inches", () => {
    expect(parseLength("15", "metric", true)).toBeCloseTo(0.15);
    expect(parseLength("6", "imperial", true)).toBeCloseTo(0.1524);
  });
  it.each(["", "abc", "3 apples", "1.2.3", "'"])("refuses “%s”", text => expect(parseLength(text, "metric")).toBeNull());
  it("reads back everything it writes", () => {
    for (const metres of [0.05, 0.3, 1, 2.7, 4.25, 12.34]) for (const units of ["metric", "imperial"] as const) for (const small of [true, false]) {
      expect(Math.abs(parseLength(formatLength(metres, units, { small }), units, small)! - metres)).toBeLessThan(0.013);
    }
  });
});

describe("settings", () => {
  it("prefer what the account holds, and survive nonsense", () => {
    expect(mergeSettings({ units: "imperial", favourites: ["a"] }, { emails: false }, { units: "metric" })).toEqual({ units: "metric", favourites: ["a"], emails: false });
    expect(mergeSettings({ units: "stone", favourites: "x" } as never)).toEqual({ units: "metric", favourites: [], emails: true });
  });
});

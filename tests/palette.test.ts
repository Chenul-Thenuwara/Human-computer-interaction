import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const colour = (name: string) => {
  const hex = css.match(new RegExp(`--(?:color-)?${name}:\\s*(#[0-9a-f]{6})`))?.[1];
  if (!hex) throw new Error(`No colour called ${name}`);
  return hex;
};
/** Brightness as WCAG 2 defines it. */
const brightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [dark, light] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};
const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  const max = Math.max(r, g, b), spread = max - Math.min(r, g, b);
  return ((max === r ? (g - b) / spread : max === g ? 2 + (b - r) / spread : 4 + (r - g) / spread) * 60 + 360) % 360;
};

describe("palette", () => {
  it.each([["pine", "peach"], ["night", "sage"], ["white", "destructive"], ["white", "lichen"]])("%s text can be read on %s", (text, ground) =>
    expect(contrast(text === "white" ? "#ffffff" : colour(text), colour(ground))).toBeGreaterThanOrEqual(text === "white" && ground === "lichen" ? 3 : 4.5));
  it.each(["night", "forest", "moss", "pine"])("white, peach, sage and mist can be read on %s", ground => {
    for (const text of ["#ffffff", colour("peach"), colour("sage"), colour("mist")]) expect(contrast(text, colour(ground))).toBeGreaterThanOrEqual(4.5);
  });
  it("sets warm peach across from the greens, and sage beside them", () => {
    const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    expect(apart(hue(colour("peach")), hue(colour("forest")))).toBeGreaterThan(130);
    expect(apart(hue(colour("sage")), hue(colour("forest")))).toBeLessThan(30);
  });
});

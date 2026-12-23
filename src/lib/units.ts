import { useMemo } from "react";
import { useUserSettings, type UserSettings } from "./user-settings";

export type Units = UserSettings["units"];
export const UNITS: { id: Units; label: string }[] = [{ id: "metric", label: "Metres" }, { id: "imperial", label: "Feet and inches" }];

const INCH = 0.0254, FOOT = 0.3048;
const trim = (value: number, digits: number) => String(Number(value.toFixed(digits)));

/** 3.5 becomes "3.50 m" or "11′ 6″". Small lengths, such as the thickness of a wall, read better as "15 cm" or "5.9″". */
export function formatLength(metres: number, units: Units, { small = false, digits = 2 } = {}): string {
  if (units === "metric") return small ? `${Math.round(metres * 100)} cm` : `${metres.toFixed(digits)} m`;
  if (small && metres < FOOT) return `${trim(metres / INCH, 1)}″`;
  const inches = Math.round(metres / INCH);
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}

/** "2 × 0.9 × 0.8 m", or every side in feet and inches */
export const formatSize = (sides: number[], units: Units) =>
  units === "metric" ? `${sides.map(side => trim(side, 2)).join(" × ")} m` : sides.map(side => formatLength(side, units)).join(" × ");

export const formatArea = (squareMetres: number, units: Units, digits = 0) =>
  units === "metric" ? `${squareMetres.toFixed(digits)} m²` : `${Math.round(squareMetres / FOOT ** 2)} ft²`;

/**
 * Reads what someone typed as metres, or returns null. A number alone is in metres or feet, or in centimetres or inches when `small`.
 * Understands "3.5", "3,5 m", "350 cm", "11 ft 6 in", "11' 6\"" and "11′ 6″".
 */
export function parseLength(text: string, units: Units, small = false): number | null {
  const clean = text.trim().toLowerCase().replace(/,/g, ".").replace(/[′’]|feet|foot|ft\.?/g, "'").replace(/[″”]|''|inches|inch|in\.?/g, '"');
  const number = String.raw`(-?\d*\.?\d+|-?\d+\.)`;
  const feet = clean.match(new RegExp(`^${number}\\s*'\\s*(?:${number}\\s*"?)?$`));
  if (feet) return Number(feet[1]) * FOOT + Number(feet[2] ?? 0) * INCH;
  const plain = clean.match(new RegExp(`^${number}\\s*(mm|cm|m|")?$`));
  if (!plain) return null;
  const unit = plain[2] ?? (units === "metric" ? (small ? "cm" : "m") : small ? '"' : "'");
  return Number(plain[1]) * { mm: 0.001, cm: 0.01, m: 1, '"': INCH, "'": FOOT }[unit as "mm" | "cm" | "m" | '"' | "'"];
}

/** Everything about sizes, in the units this person prefers. */
export function useMeasures() {
  const { settings: { units }, update } = useUserSettings();
  return useMemo(() => ({
    units,
    setUnits: (next: Units) => update({ units: next }),
    length: (metres: number, options?: { small?: boolean; digits?: number }) => formatLength(metres, units, options),
    size: (...sides: number[]) => formatSize(sides, units),
    area: (squareMetres: number, digits?: number) => formatArea(squareMetres, units, digits),
    parse: (text: string, small?: boolean) => parseLength(text, units, small),
  }), [units, update]);
}

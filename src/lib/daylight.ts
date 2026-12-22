type Color = [red: number, green: number, blue: number];

export interface Daylight {
  /** Direction towards the sun, or towards the moon after dark. East is +x and south is +z. */
  light: [x: number, y: number, z: number];
  lightColor: string;
  lightIntensity: number;
  ambient: number;
  skyTop: string;
  horizon: string;
  /** 0 (hidden) to 1 */
  stars: number;
  /** How strongly lamps show: 0 in full daylight, 1 after dark */
  lamps: number;
  night: boolean;
  /** How much of each photographed sky shows, 0 to 1 */
  skies: { morning: number; day: number; evening: number };
}

/** A typical day: up at six, highest at noon, down at six. */
const SUNRISE = 6;
const SUNSET = 18;
const HIGHEST = 62;

/** Height of the sun above the horizon, in degrees. Below zero after dark. */
export function sunHeight(hour: number): number {
  return HIGHEST * Math.sin(((hour - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI);
}

/** Colours of the sky at different sun heights. Mornings are pinker, evenings more orange. */
const SKY: { height: number; top: Color; morning: Color; evening: Color; sun: Color }[] = [
  { height: -14, top: [6, 10, 26], morning: [16, 24, 46], evening: [16, 24, 46], sun: [150, 175, 225] },
  { height: -5, top: [28, 38, 78], morning: [118, 92, 122], evening: [140, 78, 82], sun: [255, 150, 110] },
  { height: 1, top: [74, 104, 156], morning: [244, 182, 164], evening: [250, 146, 84], sun: [255, 168, 112] },
  { height: 12, top: [86, 144, 204], morning: [232, 220, 210], evening: [248, 208, 160], sun: [255, 214, 170] },
  { height: 35, top: [82, 150, 216], morning: [196, 220, 234], evening: [196, 220, 234], sun: [255, 246, 232] },
];

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const between = (value: number, low: number, high: number) => Math.min(Math.max((value - low) / (high - low), 0), 1);
const toHex = (color: Color) => `#${color.map(part => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
const blend = (a: Color, b: Color, t: number) => toHex(a.map((part, i) => mix(part, b[i], t)) as Color);

export function daylight(hour: number): Daylight {
  const time = ((hour % 24) + 24) % 24;
  const height = sunHeight(time);
  const glow = time < 12 ? "morning" : "evening";

  const upper = SKY.findIndex(step => step.height >= height);
  const to = upper === -1 ? SKY.length - 1 : upper;
  const from = Math.max(to - 1, 0);
  const t = from === to ? 1 : between(height, SKY[from].height, SKY[to].height);

  const night = height < 0;
  // The moon takes over opposite the sun, never too low to light the garden
  const angle = ((time - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI + (night ? Math.PI : 0);
  const up = Math.max(Math.abs(height), night ? 28 : 2) * (Math.PI / 180);
  const east = Math.cos(angle);
  const south = 0.45;
  const flat = Math.hypot(east, south);

  return {
    light: [(east / flat) * Math.cos(up), Math.sin(up), (south / flat) * Math.cos(up)],
    lightColor: night ? "#9fb6e6" : blend(SKY[from].sun, SKY[to].sun, t),
    lightIntensity: night ? 0.9 * between(-height, 0, 10) : 3.2 * Math.sqrt(between(height, -0.5, 40)),
    ambient: mix(0.5, 1.35, between(height, -10, 25)),
    skyTop: blend(SKY[from].top, SKY[to].top, t),
    horizon: blend(SKY[from][glow], SKY[to][glow], t),
    stars: between(-height, 4, 14),
    lamps: between(-height, -8, 3),
    night,
    skies: {
      morning: between(time, 5.2, 6.3) * (1 - between(time, 8, 9.5)),
      day: between(time, 8, 9.5) * (1 - between(time, 15.5, 17)),
      evening: between(time, 15.5, 17) * (1 - between(time, 18, 19.2)),
    },
  };
}

/** 18.5 becomes "18:30". */
export function clockTime(hour: number): string {
  const minutes = Math.round((((hour % 24) + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

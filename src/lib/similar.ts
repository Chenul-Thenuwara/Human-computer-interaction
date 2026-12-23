import type { FurnitureItem, RoomData } from "./design-context";

/** A colour as people see it: lightness, green to red, and blue to yellow (OKLab, Björn Ottosson, 2020). */
export function oklab(hex: string): [number, number, number] {
  const value = parseInt(/^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "808080", 16);
  const [r, g, b] = [value >> 16, (value >> 8) & 255, value & 255].map(channel => { const c = channel / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459085 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** 0 for the same colour, about 1 for black and white. Differences in tone count more than in lightness. */
export function colorDistance(a: string, b: string): number {
  const [one, two] = [oklab(a), oklab(b)];
  return Math.sqrt(0.6 * (one[0] - two[0]) ** 2 + 2.5 * (one[1] - two[1]) ** 2 + 2.5 * (one[2] - two[2]) ** 2);
}

const colorOf = (item: FurnitureItem) => (item.natural ? item.originalColor ?? item.color : item.color);
const PLAIN = new Set(["with", "and", "the", "for", "set", "of", "in", "brand", "amazon", "collection", "size", "piece", "x"]);
const wordsOf = (name: string) => new Set(name.toLowerCase().split(/[^a-zà-ÿ]+/).filter(word => word.length > 2 && !PLAIN.has(word)));

/** How much two names have in common. Rare words such as "rattan" say more than "chair". */
function nameLikeness(a: Set<string>, b: Set<string>, rarity: Map<string, number>): number {
  let both = 0, all = 0;
  for (const word of a) { const weight = rarity.get(word) ?? 1; all += weight; if (b.has(word)) both += weight; }
  for (const word of b) if (!a.has(word)) all += rarity.get(word) ?? 1;
  return all ? both / all : 0;
}
/** 0 when equally big. Twice as big and half as big are equally different. */
const sizeDistance = (a: FurnitureItem, b: FurnitureItem) =>
  (["width", "depth", "height"] as const).reduce((sum, side) => sum + Math.abs(Math.log(Math.max(a[side], 0.02) / Math.max(b[side], 0.02))), 0) / 3;

/** Items of the same kind that could take its place, the most alike in size, colour and style first. `distance` is 0 for twins. */
export function rankSimilar(item: FurnitureItem, catalog: FurnitureItem[]): { item: FurnitureItem; distance: number }[] {
  const ownId = item.catalogId ?? item.id;
  const kind = catalog.filter(other => other.type === item.type && other.id !== ownId && other.name !== item.name).map(other => ({ item: other, words: wordsOf(other.name) }));
  const counts = new Map<string, number>();
  kind.forEach(({ words }) => words.forEach(word => counts.set(word, (counts.get(word) ?? 0) + 1)));
  const rarity = new Map([...counts].map(([word, count]) => [word, Math.log(1 + kind.length / count)]));
  const own = wordsOf(item.name), color = colorOf(item);
  return kind
    .map(({ item: other, words }) => ({ item: other, distance: sizeDistance(item, other) + 0.9 * colorDistance(color, colorOf(other)) + 0.5 * (1 - nameLikeness(own, words, rarity)) - 0.5 * Number(own.size === 0) }))
    .sort((a, b) => a.distance - b.distance);
}

/** What usually stands in a room, the most needed first, and how many. */
const KINDS = {
  bedroom: { words: /bed|sleep|guest|master|child|kid|nursery/i, pieces: { bed: 1, nightstand: 2, wardrobe: 1, "table-lamp": 1, rug: 1, dresser: 1, mirror: 1, "ceiling-light": 1, "wall-art": 1, plant: 1 } },
  living: { words: /living|lounge|family|sitting|salon/i, pieces: { sofa: 1, "coffee-table": 1, rug: 1, "tv-unit": 1, armchair: 1, "floor-lamp": 1, "side-table": 1, "wall-art": 1, plant: 1, bookcase: 1, "ceiling-light": 1 } },
  dining: { words: /dining|restaurant|caf/i, pieces: { "dining-table": 1, "dining-chair": 4, "ceiling-light": 1, cabinet: 1, rug: 1, "wall-art": 1, plant: 1, vase: 1 } },
  kitchen: { words: /kitchen/i, pieces: { kitchen: 3, appliance: 1, "bar-stool": 2, "dining-table": 1, "ceiling-light": 1, tableware: 1, plant: 1 } },
  office: { words: /office|study|work/i, pieces: { desk: 1, "office-chair": 1, bookcase: 1, "table-lamp": 1, rug: 1, plant: 1, "wall-art": 1, clock: 1 } },
  bathroom: { words: /bath|shower|toilet|wc|spa/i, pieces: { bathroom: 3, mirror: 1, "wall-light": 1, plant: 1, laundry: 1 } },
  hall: { words: /hall|entr|landing|corridor|lobby/i, pieces: { "console-table": 1, mirror: 1, rug: 1, "ceiling-light": 1, bench: 1, "wall-art": 1, plant: 1 } },
} as const;
export type RoomKind = keyof typeof KINDS;

/** What a room is used for, from its name and what is in it. Null when nothing tells. */
export function roomKind({ name, furniture }: Pick<RoomData, "name" | "furniture">): RoomKind | null {
  const scores = (Object.keys(KINDS) as RoomKind[]).map(kind => {
    const pieces = Object.keys(KINDS[kind].pieces);
    // The first pieces of a list say most about the room
    const evidence = furniture.reduce((sum, { type }) => { const rank = pieces.indexOf(type); return rank < 0 ? sum : sum + 1 / (rank + 1); }, 0);
    return { kind, score: (KINDS[kind].words.test(name) ? 2.5 : 0) + Math.min(3, evidence) };
  });
  const best = scores.reduce((a, b) => (b.score > a.score ? b : a));
  return best.score >= 0.9 ? best.kind : null;
}

/** Names that say where a piece belongs, and the rooms where it does. */
const ELSEWHERE: [RegExp, RoomKind[]][] = [
  [/\b(bath|bathroom|vanity|laundry)\b/i, ["bathroom"]], [/\b(kitchen|pantry)\b/i, ["kitchen", "dining"]], [/\b(office|filing)\b/i, ["office"]], [/\b(outdoor|patio|garage)\b/i, []],
];
const suits = (kind: RoomKind, { name }: FurnitureItem) => ELSEWHERE.every(([words, rooms]) => rooms.includes(kind) || !words.test(name));

/** Pieces this room still misses, in colours and a style that suit what is there. One of each kind, the most needed first. */
export function suggestPieces(data: RoomData, catalog: FurnitureItem[], limit = 6): FurnitureItem[] {
  const kind = roomKind(data);
  if (!kind) return [];
  const { room, furniture } = data, floor = room.width * room.length;
  const has = (type: string) => furniture.filter(item => item.type === type).length;
  const missing = Object.entries(KINDS[kind].pieces).filter(([type, count]) => has(type) < count).slice(0, limit).map(([type]) => type);
  const palette = furniture.length ? furniture.map(item => ({ color: colorOf(item), weight: Math.sqrt(item.width * Math.max(item.depth, item.height)) })) : [{ color: room.wallColor, weight: 1 }, { color: room.floorColor, weight: 1 }];
  const total = palette.reduce((sum, { weight }) => sum + weight, 0);
  const style = new Set(furniture.flatMap(({ name }) => [...wordsOf(name)]));
  return missing.flatMap(type => {
    const twin = furniture.find(item => item.type === type);
    const best = catalog.filter(item => item.type === type && suits(kind, item) && item.width * item.depth < floor * 0.3 && item.width < Math.max(room.width, room.length) - 0.4 && item.height < room.height).map(item => {
      const color = colorOf(item);
      const near = Math.min(...palette.map(other => colorDistance(color, other.color)));
      const average = palette.reduce((sum, other) => sum + other.weight * colorDistance(color, other.color), 0) / total;
      const words = [...wordsOf(item.name)].filter(word => style.has(word)).length;
      // A second bedside table should look like the first
      const alike = twin ? sizeDistance(twin, item) + colorDistance(colorOf(twin), color) - Number(twin.catalogId === item.id) : 0;
      return { item, score: near + 0.5 * average - 0.04 * Math.min(4, words) + alike };
    }).reduce<{ item: FurnitureItem; score: number } | null>((a, b) => (!a || b.score < a.score ? b : a), null);
    return best ? [best.item] : [];
  });
}

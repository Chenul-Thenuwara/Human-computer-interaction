import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { isTrustedImageUrl } from "./showcase-data";

export interface Category { id: string; label: string }
export interface Swatch { name: string; color: string }
export interface Stat { value: string; label: string }
export interface CompanyValue { title: string; text: string }
export interface TeamMember { name: string; role: string; bio: string; image: string }

export const IMAGE_SLOTS = {
  homeLeft: "Home, left photo",
  homeCentre: "Home, centre photo",
  homeRight: "Home, right photo",
  aboutHero: "About, top background",
  aboutMission: "About, mission photo",
  aboutClosing: "About, closing background",
  contact: "Contact photo",
  signIn: "Sign-in pages, background",
} as const;
export type ImageSlot = keyof typeof IMAGE_SLOTS;

/** Everything on the site that an admin can edit. Stored in settings/site. */
export interface SiteContent {
  currency: string;
  /** What one US dollar is worth in the currency, and what building a square metre costs. Zero means not set. */
  estimates: { rate: number; building: number };
  /** What a designer's work costs, in the admin's own words */
  serviceNote: string;
  headline: { first: string; accent: string; last: string };
  categories: Category[];
  furnitureColors: Swatch[];
  wallColors: Swatch[];
  floorColors: Swatch[];
  contact: { name: string; address: string; phone: string; email: string };
  founded: string;
  stats: Stat[];
  values: CompanyValue[];
  team: TeamMember[];
  images: Record<ImageSlot, string>;
}

const HEX = /^#[0-9a-f]{6}$/i;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const image = (value: unknown) => (isTrustedImageUrl(text(value)) ? text(value) : "");
const positive = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
const list = <T,>(value: unknown, read: (row: Record<string, unknown>) => T, keep: (row: T) => boolean) =>
  (Array.isArray(value) ? value.map(row => read(record(row))).filter(keep) : []);
const swatches = (value: unknown): Swatch[] =>
  list(value, row => ({ name: text(row.name), color: text(row.color) }), row => !!row.name && HEX.test(row.color));

/** Reads stored content, dropping anything malformed so a bad entry can't break a page. */
export function parseSiteContent(raw: unknown): SiteContent {
  const data = record(raw);
  const estimates = record(data.estimates);
  const headline = record(data.headline);
  const contact = record(data.contact);
  const images = record(data.images);
  return {
    currency: text(data.currency),
    estimates: { rate: positive(estimates.rate), building: positive(estimates.building) },
    serviceNote: text(data.serviceNote).slice(0, 600),
    headline: { first: text(headline.first), accent: text(headline.accent), last: text(headline.last) },
    categories: list(data.categories, row => ({ id: text(row.id), label: text(row.label) }), row => !!row.id && !!row.label),
    furnitureColors: swatches(data.furnitureColors),
    wallColors: swatches(data.wallColors),
    floorColors: swatches(data.floorColors),
    contact: { name: text(contact.name), address: text(contact.address), phone: text(contact.phone), email: text(contact.email) },
    founded: text(data.founded),
    stats: list(data.stats, row => ({ value: text(row.value), label: text(row.label) }), row => !!row.value && !!row.label),
    values: list(data.values, row => ({ title: text(row.title), text: text(row.text) }), row => !!row.title),
    team: list(
      data.team,
      row => ({ name: text(row.name), role: text(row.role), bio: text(row.bio), image: image(row.image) }),
      row => !!row.name,
    ),
    images: Object.fromEntries(
      Object.keys(IMAGE_SLOTS).map(slot => [slot, image(images[slot])]),
    ) as Record<ImageSlot, string>,
  };
}

export const EMPTY_CONTENT = parseSiteContent(null);

const slug = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Gives new categories an ID. Existing IDs never change, because furniture refers to them. */
export function withCategoryIds(categories: Category[]): Category[] {
  const used = new Set(categories.map(category => category.id).filter(Boolean));
  return categories.map(category => {
    if (category.id) return category;
    const base = slug(category.label) || "category";
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return { ...category, id };
  });
}

/** Explains the first thing that needs fixing before saving, or returns null. */
export function contentProblem(content: SiteContent): string | null {
  if (content.currency.trim() && !content.estimates.rate) return "Say what one US dollar is worth in your currency, or leave the currency empty.";
  const labels = content.categories.map(category => category.label.trim().toLowerCase());
  if (labels.some(label => !label)) return "Every category needs a name.";
  if (new Set(labels).size !== labels.length) return "Two categories have the same name.";
  const colors = [...content.furnitureColors, ...content.wallColors, ...content.floorColors];
  if (colors.some(swatch => !swatch.name.trim())) return "Every colour needs a name.";
  if (colors.some(swatch => !HEX.test(swatch.color.trim()))) return "Colours must look like #A1B2C3.";
  if (content.stats.some(stat => !stat.value.trim() || !stat.label.trim())) return "Every number on the About page needs a value and a label.";
  if (content.values.some(value => !value.title.trim())) return "Every value on the About page needs a title.";
  if (content.team.some(member => !member.name.trim())) return "Every team member needs a name.";
  const email = content.contact.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "The contact email isn't valid.";
  const photos = [...Object.values(content.images), ...content.team.map(member => member.image)];
  if (photos.some(url => url.trim() && !isTrustedImageUrl(url.trim()))) return "Photos must be uploaded here or use an images.unsplash.com link.";
  return null;
}

/** Where a preview waits for the tab that shows it */
export const PREVIEW_KEY = "prism_content_preview";

const PARTS: Record<keyof SiteContent, string> = {
  currency: "the currency", estimates: "the cost estimates", serviceNote: "the design service", headline: "the headline", categories: "the categories", furnitureColors: "the furniture colours",
  wallColors: "the wall colours", floorColors: "the floor colours", contact: "the contact details", founded: "the founding year", stats: "the key numbers", values: "the values", team: "the team", images: "the photos",
};
/** "the headline and the photos" */
export function changedParts(before: SiteContent, after: SiteContent): string {
  const changed = (Object.keys(PARTS) as (keyof SiteContent)[]).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])).map(key => PARTS[key]);
  return changed.length ? changed.join(", ").replace(/, ([^,]*)$/, " and $1") : "the site content";
}

const siteRef = () => doc(db, "settings", "site");

export async function fetchSiteContent(): Promise<SiteContent> {
  const snapshot = await getDoc(siteRef());
  return parseSiteContent(snapshot.exists() ? snapshot.data() : null);
}

export async function saveSiteContent(content: SiteContent): Promise<SiteContent> {
  const saved = parseSiteContent({ ...content, categories: withCategoryIds(content.categories) });
  await setDoc(siteRef(), saved);
  return saved;
}

/** A first set of categories and colours an admin can load, edit and save. Never shown to visitors directly. */
export const STARTER_CONTENT: Pick<
  SiteContent,
  "categories" | "furnitureColors" | "wallColors" | "floorColors"
> = {
  categories: [
    { id: "sofa", label: "Sofas" },
    { id: "chair", label: "Chairs" },
    { id: "table", label: "Tables" },
    { id: "dining-table", label: "Dining Tables" },
    { id: "side-table", label: "Side Tables" },
    { id: "bed", label: "Beds" },
    { id: "cabinet", label: "Cabinets" },
    { id: "bookcase", label: "Bookcases" },
    { id: "clock", label: "Clocks" },
    { id: "picture-frame", label: "Picture Frames" },
    { id: "fireplace", label: "Fireplaces" },
    { id: "other", label: "Other" },
  ],
  furnitureColors: [
    { name: "Walnut", color: "#5C3D2E" },
    { name: "Oak", color: "#C8A876" },
    { name: "White", color: "#F5F5F5" },
    { name: "Charcoal", color: "#36454F" },
    { name: "Slate Blue", color: "#6A7FA8" },
    { name: "Sage", color: "#78937A" },
    { name: "Terracotta", color: "#C46B4A" },
    { name: "Blush", color: "#D4A5A5" },
    { name: "Navy", color: "#1B2A4A" },
    { name: "Cream", color: "#FFFDD0" },
    { name: "Ebony", color: "#1C1C1C" },
    { name: "Steel", color: "#8C9BAB" },
  ],
  wallColors: [
    { name: "White", color: "#FFFFFF" },
    { name: "Sage Green", color: "#354840" },
    { name: "Light Gray", color: "#E5E7EB" },
    { name: "Beige", color: "#F5F5DC" },
  ],
  floorColors: [
    { name: "Light Oak", color: "#D4A574" },
    { name: "Dark Oak", color: "#8B4513" },
    { name: "Gray Tile", color: "#9CA3AF" },
    { name: "White Tile", color: "#F3F4F6" },
  ],
};

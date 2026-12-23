import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";

export interface DesignerProfile {
  id: string;
  name: string;
  photoURL?: string;
  intro: string;
  styles: string[];
  /** Whether they take new requests */
  available: boolean;
  /** Set when they are no longer a designer, or deactivated */
  hidden?: boolean;
}

export const MAX_INTRO = 600;
export const MAX_STYLES = 6;

/** "Modern, coastal ,, modern" becomes ["Modern", "coastal"]. */
export function parseStyles(text: string): string[] {
  const seen = new Set<string>();
  return text.split(",").map(style => style.trim().slice(0, 30)).filter(style => style && !seen.has(style.toLowerCase()) && seen.add(style.toLowerCase())).slice(0, MAX_STYLES);
}

/** A designer as customers see them, from their public profile and, where that is missing, their account. */
export function toDesigner(id: string, profile: Record<string, unknown> | undefined, account?: Record<string, unknown>): DesignerProfile {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    id,
    name: text(profile?.name) || text(account?.displayName) || "Designer",
    photoURL: text(profile?.photoURL) || text(account?.photoURL) || undefined,
    intro: text(profile?.intro),
    styles: Array.isArray(profile?.styles) ? profile.styles.filter(style => typeof style === "string") : [],
    available: profile?.available !== false,
    hidden: profile?.hidden === true,
  };
}

/** Every designer who has introduced themselves. Anyone may read this. */
export async function fetchDesignerProfiles(): Promise<DesignerProfile[]> {
  const found = await getDocs(collection(db, "designer_profiles"));
  // A profile that was only ever hidden has no name
  return found.docs.filter(entry => entry.data().name && !entry.data().hidden).map(entry => toDesigner(entry.id, entry.data())).sort((a, b) => a.name.localeCompare(b.name));
}

/** Every active designer, also those without an introduction. Needs an account. The ones who take requests come first. */
export async function fetchDesigners(): Promise<DesignerProfile[]> {
  const [accounts, profiles] = await Promise.all([
    getDocs(query(collection(db, "users"), where("role", "==", "designer"))),
    getDocs(collection(db, "designer_profiles")).catch(error => { console.warn("Could not load the designers' introductions:", error); return null; }),
  ]);
  const byId = new Map(profiles?.docs.map(entry => [entry.id, entry.data()]));
  return accounts.docs
    .filter(entry => entry.data().status !== "inactive")
    .map(entry => toDesigner(entry.id, byId.get(entry.id), entry.data()))
    .sort((a, b) => Number(b.available) - Number(a.available) || a.name.localeCompare(b.name));
}

export async function fetchDesignerProfile(id: string): Promise<DesignerProfile | null> {
  const found = await getDoc(doc(db, "designer_profiles", id));
  return found.exists() && found.data().name && !found.data().hidden ? toDesigner(id, found.data()) : null;
}

export const saveDesignerProfile = (id: string, { name, photoURL, intro, styles, available }: Omit<DesignerProfile, "id" | "hidden">) =>
  setDoc(doc(db, "designer_profiles", id), { name: name.trim().slice(0, 80), photoURL: photoURL ?? null, intro: intro.trim(), styles, available, updatedAt: new Date().toISOString() }, { merge: true });

const known = new Map<string, Promise<DesignerProfile | null>>();
/** Name and photo of a customer's designer. Asked for once per visit. */
function lookUp(id: string): Promise<DesignerProfile | null> {
  let answer = known.get(id);
  if (!answer) {
    answer = (async () => {
      const profile = await getDoc(doc(db, "designer_profiles", id)).catch(() => null);
      if (profile?.data()?.name) return toDesigner(id, profile.data());
      const account = await getDoc(doc(db, "users", id));
      return account.exists() ? toDesigner(id, undefined, account.data()) : null;
    })().catch(error => { console.warn("Could not load the designer:", error); known.delete(id); return null; });
    known.set(id, answer);
  }
  return answer;
}

/** The designers with these IDs, as far as they are known already. */
export function useDesigners(ids: string[]): Map<string, DesignerProfile> {
  const [found, setFound] = useState(new Map<string, DesignerProfile>());
  const wanted = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    if (!wanted) return;
    let active = true;
    Promise.all(wanted.split(",").map(lookUp)).then(designers => {
      if (active) setFound(new Map(designers.flatMap(designer => (designer ? [[designer.id, designer] as const] : []))));
    });
    return () => { active = false; };
  }, [wanted]);
  return found;
}

const wordsOf = (text: string) => new Set(text.toLowerCase().split(/[^a-zà-ÿ]+/).filter(word => word.length > 3));

/** Designers whose styles and introduction fit what the customer likes come first. `matches` are the styles they share. */
export function matchDesigners(designers: DesignerProfile[], wish: string): { designer: DesignerProfile; matches: string[] }[] {
  const wanted = wordsOf(wish);
  const scored = designers.map(designer => {
    const matches = designer.styles.filter(style => [...wordsOf(style)].some(word => wanted.has(word)));
    const mentioned = [...wordsOf(designer.intro)].filter(word => wanted.has(word)).length;
    return { designer, matches, score: Number(designer.available) * 100 + matches.length * 10 + Math.min(5, mentioned) };
  });
  return scored.sort((a, b) => b.score - a.score).map(({ designer, matches }) => ({ designer, matches }));
}

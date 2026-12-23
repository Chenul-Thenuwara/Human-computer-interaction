"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { useAuth } from "./auth-context";
import { db } from "./firebase";
import { GUEST } from "./design-draft";

/** What one person prefers. Only they can read it. */
export interface UserSettings {
  units: "metric" | "imperial";
  /** Catalogue items they like, by ID */
  favourites: string[];
  /** Whether they get emails about requests */
  emails: boolean;
  /** Everything up to this moment has been seen in the notifications */
  noticesSeenAt?: string;
}

const DEFAULTS: UserSettings = { units: "metric", favourites: [], emails: true };
const key = (uid: string) => `prism-settings-${uid}`;

// Kept in the browser too: for guests, and for when the database can't be reached
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
};
const read = (uid: string) => { try { return localStorage.getItem(key(uid)); } catch { return null; } };
function parse(text: string | null): Partial<UserSettings> {
  try { return text ? JSON.parse(text) : {}; } catch { return {}; }
}

/** Fits together what is stored in the account, in this browser, and what a guest chose before signing in. */
export function mergeSettings(...stored: Partial<UserSettings>[]): UserSettings {
  const all = Object.assign({}, ...stored) as Partial<UserSettings>;
  return {
    units: all.units === "imperial" ? "imperial" : "metric",
    favourites: Array.isArray(all.favourites) ? all.favourites.filter(id => typeof id === "string") : [],
    emails: all.emails !== false,
    ...(typeof all.noticesSeenAt === "string" && { noticesSeenAt: all.noticesSeenAt }),
  };
}

interface SettingsValue { settings: UserSettings; update: (changes: Partial<UserSettings>) => void }
const SettingsContext = createContext<SettingsValue>({ settings: DEFAULTS, update: () => {} });

export function UserSettingsProvider({ children }: { children: ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const own = useSyncExternalStore(subscribe, () => read(uid ?? GUEST), () => null);
  const guest = useSyncExternalStore(subscribe, () => read(GUEST), () => null);
  const [stored, setStored] = useState<{ uid: string; data: Partial<UserSettings> } | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, "user_settings", uid),
      snapshot => setStored({ uid, data: snapshot.exists() ? snapshot.data() : {} }),
      error => console.warn("Could not load your settings, so the ones in this browser are used:", error),
    );
  }, [uid]);

  const settings = useMemo(() => mergeSettings(parse(guest), parse(own), stored && stored.uid === uid ? stored.data : {}), [guest, own, stored, uid]);

  const update = useCallback((changes: Partial<UserSettings>) => {
    const next = { ...settings, ...changes };
    try { localStorage.setItem(key(uid ?? GUEST), JSON.stringify(next)); } catch { /* Private windows may refuse */ }
    listeners.forEach(listener => listener());
    if (!uid) return;
    setStored(before => (before?.uid === uid ? { uid, data: { ...before.data, ...changes } } : before));
    setDoc(doc(db, "user_settings", uid), changes, { merge: true }).catch(error => console.warn("Your settings are only kept in this browser:", error));
  }, [settings, uid]);

  const value = useMemo(() => ({ settings, update }), [settings, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useUserSettings = () => useContext(SettingsContext);

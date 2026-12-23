"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Design } from "./design-context";
import { DesignTooBigError } from "./firestore-data";

/** How long to wait after the last change, and after a save that failed */
const PAUSE = 3000, RETRY = 20_000;

export type AutosaveState = "idle" | "saving" | "failed";

/** Whether a design is in the person's account already. Copies and new designs start with both dates equal. */
export const isStored = (design: Design | null, savedAt: string | null) => !!design && !!savedAt && savedAt !== design.createdAt;

/** Saves changes by itself once a design has been saved and named for the first time. */
export function useAutosave({ design, savedAt, enabled, save }: { design: Design | null; savedAt: string | null; enabled: boolean; save: (design: Design) => Promise<unknown> }) {
  const [state, setState] = useState<AutosaveState>("idle");
  const [attempt, setAttempt] = useState(0);
  const waiting = enabled && isStored(design, savedAt) && design?.updatedAt !== savedAt;

  const run = useEffectEvent(async () => {
    if (!design || !waiting || state === "saving") return;
    setState("saving");
    try {
      await save(design);
      setState("idle");
    } catch (error) {
      console.error("Saving by itself failed:", error);
      setState("failed");
      // Trying again can't help a design that is too big
      if (!(error instanceof DesignTooBigError)) setTimeout(() => setAttempt(n => n + 1), RETRY);
    }
  });

  const version = design?.updatedAt;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => void run(), PAUSE);
    return () => clearTimeout(timer);
  }, [waiting, version, attempt]);

  // Going to another tab or app may be the end of the visit
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void run(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  return state;
}

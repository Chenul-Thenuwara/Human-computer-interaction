"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-context";
import { useDesign, type Design } from "./design-context";
import { unsavedDraft } from "./design-draft";

/** Asks before leaving changes behind. Returns whether to go on. */
export function confirmLeaving(design: Design | null) {
  return !design || window.confirm(`“${design.name}” has changes you haven't saved. Leave without saving them?`);
}

/** Opens a saved design in the editor, or whatever the address asks for, without silently dropping unsaved work. */
export function useOpenEditor() {
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentDesign } = useDesign();

  return useCallback((design: Design | null, address = "") => {
    if (!confirmLeaving(unsavedDraft(user?.uid))) return;
    setCurrentDesign(design);
    router.push(`/design/new${address}`);
  }, [router, user, setCurrentDesign]);
}

import type { Design } from "./design-context";

// Kept in sessionStorage so work survives a refresh but not a closed tab or a logout.
const KEY = "prism_design_draft";

/** Owns the design of someone who isn't signed in. It passes to the account they sign in with in the same tab. */
export const GUEST = "guest";

export interface DesignDraft {
  uid: string;
  design: Design;
  /** `updatedAt` of the last saved version; differs from `design.updatedAt` when there are unsaved changes. */
  savedAt: string | null;
  /** What the editor's address asked for, such as "?example=lake-cabin", so a refresh finds the same design */
  source?: string;
}

export function writeDraft(draft: DesignDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch (error) {
    console.warn("Could not keep a local draft:", error);
  }
}

export function readDraft(uid: string): DesignDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as DesignDraft | null;
    if (!draft?.design || (draft.uid !== uid && draft.uid !== GUEST)) return null;
    // A guest's design isn't in any account yet
    return draft.uid === uid ? draft : { ...draft, uid, savedAt: null };
  } catch {
    return null;
  }
}

/** The design with unsaved changes that this person left open, if there is one. */
export function unsavedDraft(uid: string | undefined): Design | null {
  const draft = typeof window === "undefined" || !uid ? null : readDraft(uid);
  return draft && draft.design.updatedAt !== draft.savedAt ? draft.design : null;
}

export function clearDraft() {
  if (typeof window !== "undefined") sessionStorage.removeItem(KEY);
}

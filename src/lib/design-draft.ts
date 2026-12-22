import type { Design } from "./design-context";

// Kept in sessionStorage so work survives a refresh but not a closed tab or a logout.
const KEY = "prism_design_draft";

interface DesignDraft {
  uid: string;
  design: Design;
  /** `updatedAt` of the last saved version; differs from `design.updatedAt` when there are unsaved changes. */
  savedAt: string | null;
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
    return draft?.uid === uid && draft.design ? draft : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  if (typeof window !== "undefined") sessionStorage.removeItem(KEY);
}

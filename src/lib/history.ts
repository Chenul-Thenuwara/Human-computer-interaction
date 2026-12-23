import type { Design } from "./design-context";

/** A design with the versions before and after it. */
export interface History {
  past: Design[];
  present: Design | null;
  future: Design[];
  /** The press or key that made the last change. One drag is one step, however many updates it sends. */
  gesture: number | null;
}

const MAX_STEPS = 100;

export const newHistory = (present: Design | null): History => ({ past: [], present, future: [], gesture: null });

const content = ({ rooms, roof, outdoor, cover }: Design) => JSON.stringify([rooms, roof, outdoor, cover]);

/** Records an edit. Edits from the same gesture are undone together, and ones that change nothing are ignored. */
export function record(history: History, next: Design, gesture: number): History {
  const { past, present } = history;
  if (!present) return newHistory(next);
  if (content(present) === content(next)) return history;
  const continues = gesture === history.gesture && past.length > 0;
  return { past: continues ? past : [...past, present].slice(-MAX_STEPS), present: next, future: [], gesture };
}

/** Names belong to the save dialog, so stepping back never changes them. */
const keepNames = (version: Design, { name, customerName }: Design): Design => ({ ...version, name, customerName });

export function undo(history: History): History {
  const { past, present, future } = history;
  if (!present || past.length === 0) return history;
  return { past: past.slice(0, -1), present: keepNames(past[past.length - 1], present), future: [present, ...future], gesture: null };
}

export function redo(history: History): History {
  const { past, present, future } = history;
  if (!present || future.length === 0) return history;
  return { past: [...past, present], present: keepNames(future[0], present), future: future.slice(1), gesture: null };
}

let gesture = 0;
/** Changes with every new press or key, but not while one is held down. */
export const currentGesture = () => gesture;

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => { gesture++; }, true);
  window.addEventListener("keydown", e => { if (!e.repeat) gesture++; }, true);
}

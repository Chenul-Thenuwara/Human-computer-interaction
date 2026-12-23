import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(changed: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** Whether the visitor asked their device for less movement. */
export const useCalm = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);

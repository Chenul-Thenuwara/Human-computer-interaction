import { useCallback, useEffect, useState } from "react";

/** Loads something once, with a way to try again and to change what was loaded. Pass a function that stays the same. */
export function useLoaded<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    load().then(found => { if (active) setData(found); }).catch(error => { console.error("Could not load:", error); if (active) setFailed(true); });
    return () => { active = false; };
  }, [load, enabled, attempt]);
  const retry = useCallback(() => { setFailed(false); setAttempt(n => n + 1); }, []);
  const change = useCallback((next: (now: T) => T) => setData(now => (now === null ? now : next(now))), []);
  return { data, failed, retry, change };
}

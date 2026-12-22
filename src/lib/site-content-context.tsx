"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { EMPTY_CONTENT, fetchSiteContent, type SiteContent } from "./site-content";

interface SiteContentValue {
  content: SiteContent;
  status: "loading" | "ready" | "error";
  setContent: (content: SiteContent) => void;
  reload: () => void;
}

const SiteContentContext = createContext<SiteContentValue | null>(null);

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(EMPTY_CONTENT);
  const [status, setStatus] = useState<SiteContentValue["status"]>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchSiteContent()
      .then(loaded => {
        if (cancelled) return;
        setContent(loaded);
        setStatus("ready");
      })
      .catch(error => {
        console.error("Error loading site content:", error);
        if (!cancelled) setStatus("error");
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const reload = useCallback(() => {
    setStatus("loading");
    setAttempt(n => n + 1);
  }, []);

  const value = useMemo(() => ({ content, status, setContent, reload }), [content, status, reload]);
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

export function useSiteContent() {
  const value = useContext(SiteContentContext);
  if (!value) throw new Error("useSiteContent must be used inside SiteContentProvider");
  return value;
}

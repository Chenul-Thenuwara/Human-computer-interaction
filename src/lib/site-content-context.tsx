"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { EMPTY_CONTENT, fetchSiteContent, parseSiteContent, PREVIEW_KEY, type SiteContent } from "./site-content";

interface SiteContentValue {
  content: SiteContent;
  status: "loading" | "ready" | "error";
  setContent: (content: SiteContent) => void;
  reload: () => void;
  /** This tab shows changes an admin has not saved yet */
  preview: boolean;
}

const SiteContentContext = createContext<SiteContentValue | null>(null);

/** Changes an admin wants to look at before saving. The tab they were opened in keeps showing them. */
function previewContent(): SiteContent | null {
  try {
    if (new URLSearchParams(window.location.search).get("preview") === "1") sessionStorage.setItem(PREVIEW_KEY, "1");
    const stored = sessionStorage.getItem(PREVIEW_KEY) && localStorage.getItem(PREVIEW_KEY);
    return stored ? parseSiteContent(JSON.parse(stored)) : null;
  } catch {
    return null;
  }
}

function closePreview() {
  sessionStorage.removeItem(PREVIEW_KEY);
  window.close();
  // A tab that can't be closed goes back to the real site
  window.location.replace(window.location.pathname);
}

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(EMPTY_CONTENT);
  const [status, setStatus] = useState<SiteContentValue["status"]>("loading");
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const unsaved = previewContent();
    (unsaved ? Promise.resolve(unsaved) : fetchSiteContent())
      .then(loaded => {
        if (cancelled) return;
        setPreview(!!unsaved);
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

  const value = useMemo(() => ({ content, status, setContent, reload, preview }), [content, status, reload, preview]);
  return (
    <SiteContentContext.Provider value={value}>
      {children}
      {preview && (
        <div role="status" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl border border-peach/60 bg-forest px-5 py-2 text-sm text-white shadow-2xl">
          Preview. Only you see this until you save.
          <button type="button" className="min-h-11 underline underline-offset-4 hover:text-peach" onClick={closePreview}>Close the preview</button>
        </div>
      )}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  const value = useContext(SiteContentContext);
  if (!value) throw new Error("useSiteContent must be used inside SiteContentProvider");
  return value;
}

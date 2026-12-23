"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useDesign } from "@/lib/design-context";
import { unsavedDraft } from "@/lib/design-draft";

/** Leads back to a design that was left without saving. */
export function UnsavedDesign() {
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentDesign, currentDesign } = useDesign();
  const [design, setDesign] = useState(() => unsavedDraft(user?.uid));
  if (!design) return null;

  const discard = () => {
    if (!window.confirm(`Throw away the unsaved changes to “${design.name}”?`)) return;
    setCurrentDesign(null);
    setDesign(null);
  };

  return (
    <section aria-label="Unsaved design" className="flex flex-col gap-4 rounded-2xl border border-amber-300/50 bg-amber-300/10 p-5 sm:flex-row sm:items-center">
      <p className="flex-1"><strong className="font-medium">{design.name}</strong> has changes you haven&apos;t saved.</p>
      <div className="flex gap-2">
        <Button variant="ghost" className="h-11" onClick={discard}>Discard</Button>
        {/* Without an open design, the editor picks up the stored draft */}
        <Button className="h-11" onClick={() => router.push(currentDesign || !design.requestId ? "/design/new" : `/design/new?requestId=${design.requestId}`)}>Keep working</Button>
      </div>
    </section>
  );
}

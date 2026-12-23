"use client";

import { useEffect, useState } from "react";
import { ChevronDown, CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/components/ui/utils";
import { useAuth } from "@/lib/auth-context";
import { GUEST } from "@/lib/design-draft";
import { topicsFor, type GuidePlace } from "@/lib/guide";
import { hasSeenTour, rememberTour, type TourName } from "@/lib/tours";
import { isTyping } from "@/lib/typing";
import { Controls, TopicSteps } from "./TopicSteps";
import { Tour } from "./Tour";

const somethingOpen = () => !!document.querySelector("dialog[open]");

/**
 * Opens short instructions for the screen it is on. It also shows people around the first time they come here.
 * `tour` can change while it is on the screen, as when the editor goes from the plan to 3D.
 */
export function HelpButton({ place, tour, className, label = "Help" }: { place: GuidePlace; tour: TourName; className?: string; label?: string }) {
  const uid = useAuth().user?.uid ?? GUEST;
  const [open, setOpen] = useState<"help" | "tour" | null>(null);

  useEffect(() => {
    if (hasSeenTour(tour, uid)) return;
    // The page gets a moment to fill in first
    const timer = setInterval(() => {
      if (somethingOpen()) return;
      clearInterval(timer);
      setOpen("tour");
    }, 1200);
    return () => clearInterval(timer);
  }, [tour, uid]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || isTyping(e.target) || somethingOpen()) return;
      e.preventDefault();
      setOpen("help");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button type="button" data-tour="help" onClick={() => setOpen("help")} title="Help (?)"
        className={cn("flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm text-white/85 hover:bg-white/10", className)}>
        <CircleHelp className="size-4" aria-hidden /><span className="max-sm:sr-only">{label}</span>
      </button>
      {open === "tour" && <Tour key={tour} tour={tour} onClose={() => { rememberTour(tour, uid); setOpen(null); }} />}
      {open === "help" && (
        <Modal title="Help" description="Pick what you want to do." onClose={() => setOpen(null)} className="max-w-2xl">
          <div className="mt-5 divide-y divide-white/10 border-y border-white/10">
            {topicsFor(place).map(topic => (
              <details key={topic.id} name="help" className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-lg hover:text-peach">
                  {topic.title}<ChevronDown className="size-5 shrink-0 text-white/70 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="pb-5"><TopicSteps topic={topic} /></div>
              </details>
            ))}
          </div>
          {place === "editor" && <div className="mt-6"><Controls /></div>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button asChild variant="ghost" size="lg" className="mr-auto"><a href="/guide" target="_blank" rel="noopener">Open the full guide</a></Button>
            <Button type="button" variant="outline" size="lg" onClick={() => setOpen("tour")}>Show me around</Button>
            <Button type="button" size="lg" onClick={() => setOpen(null)}>Close</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

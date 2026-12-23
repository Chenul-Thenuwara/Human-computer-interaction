"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { placeCard, TOURS, type Box, type TourName } from "@/lib/tours";
import { Strong } from "./Strong";

/** The part of the screen a step points at. On phones, some parts have a second place, so the first one that can be seen counts. */
function findTarget(name: string): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find(element => element.getClientRects().length > 0) ?? null;
}

/** Room around the lit part */
const EDGE = 6;

/** Points out the parts of a screen one after another. Everything else is dimmed, and can't be used until the tour ends. */
export function Tour({ tour, onClose }: { tour: TourName; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const id = useId();
  // Parts that aren't on this screen are left out
  const [steps] = useState(() => TOURS[tour].filter(({ target }) => !target || findTarget(target)));
  const [index, setIndex] = useState(0);
  const [place, setPlace] = useState<{ card: { left: number; top: number }; light: Box | null } | null>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    const target = step?.target ? findTarget(step.target) : null;
    target?.scrollIntoView({ block: "center", behavior: "instant" });
    next.current?.focus({ preventScroll: true });
    const measure = () => {
      if (!card.current) return;
      const box = target?.getBoundingClientRect();
      // A part taller than the screen is lit as far as it can be seen
      const top = box ? Math.max(0, box.top - EDGE) : 0, left = box ? Math.max(0, box.left - EDGE) : 0;
      const light = box ? { left, top, width: Math.min(innerWidth, box.right + EDGE) - left, height: Math.min(innerHeight, box.bottom + EDGE) - top } : null;
      setPlace({ card: placeCard(light, { width: card.current.offsetWidth, height: card.current.offsetHeight }, { width: innerWidth, height: innerHeight }), light });
    };
    // Runs at once, and again when the words, the part or the window change size
    const watcher = new ResizeObserver(measure);
    watcher.observe(document.documentElement);
    if (card.current) watcher.observe(card.current);
    if (target) watcher.observe(target);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  if (!step) return null;
  const light = place?.light;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onKeyDown={e => {
        if (e.key === "ArrowRight" && !last) setIndex(index + 1);
        if (e.key === "ArrowLeft" && index > 0) setIndex(index - 1);
        e.stopPropagation();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-transparent text-white backdrop:bg-transparent"
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute rounded-xl transition-all duration-300 motion-reduce:transition-none ${light ? "ring-2 ring-peach" : ""}`}
        style={{ ...(light ?? { left: "50%", top: "50%", width: 0, height: 0 }), boxShadow: "0 0 0 200vmax rgb(6 14 12 / 0.72)" }}
      />
      <div
        ref={card}
        className="absolute w-[min(22rem,calc(100vw-1.5rem))] space-y-3 rounded-2xl border border-white/15 bg-forest p-5 shadow-2xl transition-[left,top] duration-300 motion-reduce:transition-none"
        style={place ? place.card : { left: 12, top: 12, visibility: "hidden" }}
      >
        <div aria-live="polite" className="space-y-2">
          <h2 id={`${id}-title`} className="text-xl">{step.title}</h2>
          <p id={`${id}-text`} className="text-white/85"><Strong text={step.text} /></p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <p className="mr-auto text-sm text-white/75 tabular-nums">{index + 1} of {steps.length}</p>
          {!last && <Button type="button" variant="ghost" className="h-11 px-3" onClick={onClose}>Skip</Button>}
          {index > 0 && <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setIndex(index - 1)}>Back</Button>}
          <Button ref={next} type="button" className="h-11 px-5" onClick={() => (last ? onClose() : setIndex(index + 1))}>{last ? "Done" : "Next"}</Button>
        </div>
      </div>
    </dialog>
  );
}

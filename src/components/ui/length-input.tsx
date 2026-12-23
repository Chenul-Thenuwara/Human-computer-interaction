"use client";

import { useState } from "react";
import { useMeasures } from "@/lib/units";
import { cn } from "./utils";

/** A length to type. It is used when typing finishes, so half-typed numbers never move a wall. */
export function LengthInput({ label, value, small = false, digits, disabled, onCommit, className }: { label: string; value: number; small?: boolean; digits?: number; disabled?: boolean; onCommit: (metres: number) => void; className?: string }) {
  const measures = useMeasures();
  const [text, setText] = useState<string | null>(null);
  const shown = measures.length(value, { small, digits });
  const commit = () => {
    const next = text === null || text === shown ? null : measures.parse(text, small);
    if (next !== null) onCommit(Math.round(next * 1000) / 1000);
    setText(null);
  };
  return (
    <input
      type="text" aria-label={label} disabled={disabled} value={text ?? shown}
      onFocus={e => { setText(shown); e.target.select(); }} onChange={e => setText(e.target.value)} onBlur={commit}
      onKeyDown={e => {
        if (e.key === "Enter") { e.preventDefault(); commit(); }
        if (e.key === "Escape") { e.stopPropagation(); setText(null); }
      }}
      className={cn("h-11 w-full min-w-0 rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white hover:border-white/40 disabled:opacity-50", className)}
    />
  );
}

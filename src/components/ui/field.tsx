import type { ReactNode } from "react";

export const fieldClass =
  "w-full min-w-0 rounded-xl border border-white/20 bg-black/20 px-4 py-3 text-base text-white placeholder:text-white/60 outline-none transition-colors focus-visible:border-peach focus-visible:ring-2 focus-visible:ring-peach/50 disabled:opacity-60 [&>option]:bg-forest";

/** A labelled form control. Wrapping the control in the label ties the two together. */
export function Field({ label, hint, className = "", children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block space-y-2 ${className}`}>
      <span className="block text-sm text-white/80">{label}</span>
      {children}
      {hint && <span className="block text-xs text-white/70">{hint}</span>}
    </label>
  );
}

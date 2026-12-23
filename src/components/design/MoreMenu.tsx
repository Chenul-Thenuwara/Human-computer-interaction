"use client";

import { useId } from "react";
import { EllipsisVertical, type LucideIcon } from "lucide-react";

/** On phones, the actions that don't fit in the bar of the editor. */
export function MoreMenu({ actions }: { actions: { label: string; icon: LucideIcon; run: () => void }[] }) {
  const id = useId();
  return (
    <div className="sm:hidden">
      <button type="button" popoverTarget={id} aria-label="More" title="More" className="grid size-11 place-items-center rounded-lg hover:bg-white/10"><EllipsisVertical className="size-4" aria-hidden /></button>
      <div id={id} popover="auto" className="fixed inset-auto right-2 top-16 m-0 w-60 rounded-2xl border border-white/20 bg-forest p-2 text-white shadow-2xl">
        {actions.map(({ label, icon: Icon, run }) => (
          <button key={label} type="button" onClick={() => { document.getElementById(id)?.hidePopover(); run(); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-white/10"><Icon className="size-4" aria-hidden /> {label}</button>
        ))}
      </div>
    </div>
  );
}

"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "./utils";

interface ModalProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  /** Blocks closing with Escape or the backdrop while something is being saved */
  busy?: boolean;
  className?: string;
  children?: ReactNode;
}

const FOCUSABLE = "a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex='0']";

/** Native modal dialog: keeps focus inside, closes on Escape and returns focus when closed. */
export function Modal({ title, description, onClose, busy = false, className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    if (dialog) {
      // A form starts in its first field, unless that would push up a phone's keyboard. Anything else starts at the title, never on a button like "Delete".
      const first = dialog.querySelector<HTMLElement>(`[data-content] :is(${FOCUSABLE})`);
      const typing = first?.matches("textarea, select, input:not([type=radio], [type=checkbox], [type=file])") && !matchMedia("(pointer: coarse)").matches;
      (typing ? first : dialog.querySelector<HTMLElement>("h2"))?.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    }
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/10 bg-forest text-white shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm",
        className,
      )}
    >
      {/* The title and the way out stay in sight while a tall window scrolls */}
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-forest px-6 pb-1 pt-4 sm:px-8 sm:pt-6">
        <h2 id={`${id}-title`} tabIndex={-1} className="min-w-0 break-words text-2xl font-medium outline-none" style={{ fontFamily: "var(--font-italiana)" }}>{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} disabled={busy} className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-40"><X className="size-5" aria-hidden /></button>
      </div>
      <div data-content className="px-6 pb-6 sm:px-8 sm:pb-8">
        {description && <div id={`${id}-description`} className="mt-2 text-sm text-white/70 leading-relaxed">{description}</div>}
        {children}
      </div>
    </dialog>
  );
}

"use client";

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

/** Native modal dialog: keeps focus inside, closes on Escape and returns focus when closed. */
export function Modal({ title, description, onClose, busy = false, className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The browser scrolls to the first field, which would hide the title of a tall window
    if (dialog) dialog.scrollTop = 0;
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
      <div className="p-6 sm:p-8">
        <h2 id={`${id}-title`} className="text-2xl font-medium" style={{ fontFamily: "var(--font-italiana)" }}>{title}</h2>
        {description && <div id={`${id}-description`} className="mt-2 text-sm text-white/70 leading-relaxed">{description}</div>}
        {children}
      </div>
    </dialog>
  );
}

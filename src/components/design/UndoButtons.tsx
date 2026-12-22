"use client";

import { useEffect } from "react";
import { Redo2, Undo2 } from "lucide-react";
import { useDesign } from "@/lib/design-context";
import { Button } from "@/components/ui/button";

/** Typing has its own undo, so leave text boxes alone. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || !!target.closest("textarea, input:not([type=checkbox], [type=range], [type=color])"));

/** Undo and redo for the open design, with Ctrl+Z and Ctrl+Y (or Shift+Ctrl+Z). */
export function UndoButtons() {
  const { undo, redo, canUndo, canRedo } = useDesign();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      const action = key === "z" ? (e.shiftKey ? redo : undo) : key === "y" ? redo : null;
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  return (
    <div role="group" aria-label="Undo and redo" className="flex shrink-0">
      <Button type="button" variant="ghost" size="icon" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo} className="size-11"><Undo2 /></Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={redo} className="size-11"><Redo2 /></Button>
    </div>
  );
}

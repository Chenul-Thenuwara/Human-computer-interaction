"use client";

import { useEffect, useState } from "react";
import { Copy, Globe, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useDesign, type Design } from "@/lib/design-context";
import { clearDraft, readDraft } from "@/lib/design-draft";
import { deleteDesign, isShowcased, shareDesign, unshareDesign } from "@/lib/showcase";
import { copyDesign } from "@/lib/new-design";
import { normalizeDesign } from "@/lib/normalize-design";
import { useOpenEditor } from "@/lib/use-open-editor";
import { DesignPicture } from "./DesignPicture";
import { PrivateLink } from "./PrivateLink";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

interface DesignActionsProps {
  design: Design;
  onDeleted: () => void;
}

/** Showcase and delete buttons for a design in the portfolio. */
export function DesignActions({ design, onDeleted }: DesignActionsProps) {
  const { user } = useAuth();
  const { currentDesign, setCurrentDesign } = useDesign();
  const openEditor = useOpenEditor();
  const [open, setOpen] = useState<"showcase" | "delete" | null>(null);
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(design.name);
  const name = design.name || "Untitled Design";

  useEffect(() => {
    let active = true;
    isShowcased(design.id)
      .then(result => { if (active) setShared(result); })
      .catch(error => console.warn("Could not check the showcase:", error));
    return () => { active = false; };
  }, [design.id]);

  const run = async (action: () => Promise<void>, success: string, failure: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      setOpen(null);
      return true;
    } catch (error) {
      console.error(failure, error);
      toast.error(failure);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !user) return;
    const done = await run(
      () => shareDesign(design, title, user.displayName || "Prism designer", user.uid),
      shared ? "Showcase copy updated" : "Your design is now in the gallery",
      "Your design could not be shared. Please try again.",
    );
    if (done) setShared(true);
  };

  const handleUnshare = async () => {
    const done = await run(
      () => unshareDesign(design.id),
      "Removed from the gallery",
      "Your design could not be removed from the gallery. Please try again.",
    );
    if (done) setShared(false);
  };

  const handleDelete = async () => {
    if (!user) return;
    const done = await run(
      () => deleteDesign(design.id, user.uid),
      `${name} was deleted`,
      "Your design could not be deleted. Please try again.",
    );
    if (!done) return;
    if (currentDesign?.id === design.id) setCurrentDesign(null);
    if (readDraft(user.uid)?.design.id === design.id) clearDraft();
    onDeleted();
  };

  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => openEditor(copyDesign(design))} aria-label={`Make a copy of ${name}`} title="Make a copy" className="size-11 rounded-xl text-white/75 hover:bg-white/10 hover:text-white">
        <Copy className="w-4 h-4" />
      </Button>
      <PrivateLink design={design} />
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen("showcase")}
        aria-label={shared ? `${name} is in the gallery. Change sharing` : `Share ${name} in the gallery`}
        title={shared ? "In the gallery" : "Share in the gallery"}
        className={`size-11 rounded-xl hover:bg-white/10 hover:text-white ${shared ? "text-sage" : "text-white/75"}`}
      >
        <Globe className="w-4 h-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen("delete")}
        aria-label={`Delete ${name}`}
        title="Delete"
        className="size-11 rounded-xl text-white/75 hover:text-red-300 hover:bg-red-500/10"
      >
        <Trash2 className="w-4 h-4" />
      </Button>

      {open === "showcase" && (
        <Modal
          title={shared ? "Shared in the gallery" : "Share in the gallery"}
          description="Anyone will be able to see this title, your name, the room names and the layout. Customer names and notes are never shared."
          onClose={() => setOpen(null)}
          busy={busy}
        >
          <form onSubmit={handleShare} className="mt-6 space-y-6">
            <figure className="space-y-2">
              <DesignPicture cover={design.cover} rooms={normalizeDesign(design).rooms} className="aspect-video w-full rounded-xl" />
              {!design.cover && <figcaption className="text-sm text-white/75">To show a real picture, open the design, go to the 3D view and choose “Use this view as the cover”.</figcaption>}
            </figure>
            <div className="space-y-2">
              <Label htmlFor={`title-${design.id}`}>Public title</Label>
              <Input
                id={`title-${design.id}`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                required
                className="h-11 bg-black/20 border-white/20"
              />
              {shared && <p className="text-xs text-white/75">Later edits stay private until you update the shared copy.</p>}
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setOpen(null)} disabled={busy}>Cancel</Button>
              {shared && (
                <Button type="button" variant="outline" onClick={handleUnshare} disabled={busy} className="border-white/20">
                  Remove
                </Button>
              )}
              <Button type="submit" disabled={busy || !title.trim()}>
                {busy ? "Saving..." : shared ? "Update copy" : "Share"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {open === "delete" && (
        <Modal
          title="Delete this design?"
          description={
            <>
              <strong className="text-white font-medium">{name}</strong> will be permanently deleted
              {shared && " and removed from the gallery"}, and any private link to it stops working. This can&apos;t be undone.
              {design.requestId && " Your customer will no longer be able to view it, and their request will go back to “Being designed”."}
            </>
          }
          onClose={() => setOpen(null)}
          busy={busy}
        >
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="ghost" onClick={() => setOpen(null)} disabled={busy}>Keep design</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={busy}>
              {busy ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

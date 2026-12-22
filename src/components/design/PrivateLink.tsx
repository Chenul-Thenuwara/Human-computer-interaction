"use client";

import { useEffect, useState } from "react";
import { Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice, Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import type { Design } from "@/lib/design-context";
import { findLinks, linkAddress, removeLink, saveLink } from "@/lib/design-links";

function LinkDialog({ design, uid, onClose }: { design: Design; uid: string; onClose: () => void }) {
  const { user } = useAuth();
  /** `undefined` while loading, `null` when there is no link */
  const [linkId, setLinkId] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    findLinks(design.id, uid)
      .then(([link]) => { if (active) setLinkId(link?.id ?? null); })
      .catch(error => {
        console.error("Error loading the link:", error);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, [design.id, uid]);

  const run = async (action: () => Promise<string | null>, success: string) => {
    setBusy(true);
    try {
      setLinkId(await action());
      toast.success(success);
    } catch (error) {
      console.error("Error changing the link:", error);
      toast.error("That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const save = (success: string) => run(() => saveLink(design, uid, user?.displayName || "Prism designer", linkId ?? undefined), success);
  const copy = () => navigator.clipboard.writeText(linkAddress(linkId!)).then(
    () => toast.success("Link copied"),
    () => toast.error("The link couldn't be copied. Select it and copy it yourself."),
  );

  return (
    <Modal
      title="Private link"
      description="Anyone with the link can look around this design in 3D without signing in. They see its name, your name and the rooms, and can't change anything. Customer names and notes are never shown."
      onClose={onClose}
      busy={busy}
    >
      <div className="mt-6 space-y-5">
        {failed ? <Notice tone="error">The link couldn&apos;t be loaded. Close this window and try again.</Notice>
          : linkId === undefined ? <Spinner label="Loading the link" />
          : linkId === null ? (
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="ghost" size="lg" onClick={onClose} disabled={busy}>Cancel</Button>
              <Button size="lg" onClick={() => save("Your link is ready")} disabled={busy}>{busy ? "Creating…" : "Create link"}</Button>
            </div>
          ) : (
            <>
              <Field label="Link" hint="It shows the design as it was when you made or updated the link.">
                <input readOnly value={linkAddress(linkId)} onFocus={e => e.target.select()} className={fieldClass} />
              </Field>
              <div className="flex flex-wrap justify-end gap-3">
                <Button variant="ghost" size="lg" className="text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={() => run(async () => { await removeLink(linkId); return null; }, "The link no longer works")} disabled={busy}>Turn off</Button>
                <Button variant="outline" size="lg" onClick={() => save("The link shows your latest saved design")} disabled={busy}>Update</Button>
                <Button size="lg" onClick={copy} disabled={busy}><Copy aria-hidden /> Copy</Button>
              </div>
            </>
          )}
      </div>
    </Modal>
  );
}

/** Lets the author show one design to people they choose. */
export function PrivateLink({ design }: { design: Design }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={`Private link to ${design.name || "Untitled Design"}`} title="Private link" className="size-11 rounded-xl text-white/75 hover:bg-white/10 hover:text-white">
        <Link2 className="size-4" />
      </Button>
      {open && user && <LinkDialog design={design} uid={user.uid} onClose={() => setOpen(false)} />}
    </>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { History, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice, Spinner } from "@/components/ui/notice";
import { useDesign, type Design } from "@/lib/design-context";
import { DesignTooBigError } from "@/lib/firestore-data";
import { timeAgo } from "@/lib/notices";
import { contentOf, fetchVersions, keepVersion, MAX_VERSIONS, removeVersion, showVersion, type Version } from "@/lib/versions";
import { DesignPicture } from "./DesignPicture";

export function VersionsDialog({ design, forCustomer, onClose }: { design: Design; forCustomer: boolean; onClose: () => void }) {
  const { updateDesign } = useDesign();
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchVersions(design.id).then(found => { if (active) setVersions(found); }).catch(error => {
      console.error("Error loading the versions:", error);
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [design.id]);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
    } catch (error) {
      console.error("Error changing the versions:", error);
      toast.error(error instanceof DesignTooBigError ? error.message : "That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const full = (versions?.filter(({ auto }) => !auto).length ?? 0) >= MAX_VERSIONS;
  const keep = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    void run(async () => {
      const added = await keepVersion(design, name);
      setVersions(list => [added, ...(list ?? [])]);
      setName("");
    }, "This version is kept");
  };
  const restore = (version: Version) => run(async () => {
    // What is there now can be found again too
    await keepVersion(design, `Before going back to ${version.name}`, true);
    updateDesign(contentOf(version));
    onClose();
  }, `You're back at ${version.name}`);

  return (
    <Modal title="Versions" description="Keep the design as it is now, try something else, and come back whenever you like." onClose={onClose} busy={busy} className="max-w-2xl">
      <form onSubmit={keep} className="mt-5 flex flex-wrap items-end gap-3">
        <Field label="Keep it as" className="min-w-48 flex-1"><input maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder="Option A" className={fieldClass} /></Field>
        <Button type="submit" className="h-11" disabled={busy || !name.trim() || full}>Keep this version</Button>
      </form>
      {full && <p className="mt-2 text-sm text-white/80">You have {MAX_VERSIONS} versions. Delete one to keep another.</p>}
      <div className="mt-6">
        {failed ? <Notice tone="error">The versions couldn&apos;t be loaded. Close this window and try again.</Notice>
          : !versions ? <Spinner label="Loading the versions" />
          : versions.length === 0 ? <p className="py-6 text-center text-white/80">No versions yet.{forCustomer && " One is kept by itself every time you send the design to your customer."}</p>
          : (
            <ul className="divide-y divide-white/10 border-y border-white/10">
              {versions.map(version => (
                <li key={version.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                  <DesignPicture cover={version.cover} rooms={version.rooms} className="h-20 w-32 shrink-0 rounded-lg p-2" />
                  <div className="min-w-40 flex-1">
                    <h3 className="break-words text-lg">{version.name}</h3>
                    <p className="text-sm text-white/75">{timeAgo(version.savedAt)}</p>
                    {forCustomer && (
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                        <input
                          type="checkbox" checked={!!version.shown} disabled={busy} className="size-5 accent-peach"
                          onChange={e => {
                            const shown = e.target.checked;
                            void run(async () => {
                              await showVersion(design.id, version.id, shown);
                              setVersions(list => list!.map(other => (other.id === version.id ? { ...other, shown } : other)));
                            }, shown ? "Your customer can compare this version" : "Your customer no longer sees this version");
                          }}
                        /> Offer it to my customer
                      </label>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => void restore(version)}>Go back to it</Button>
                    <Button type="button" variant="ghost" size="icon" className="size-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Delete ${version.name}`} title="Delete" disabled={busy}
                      onClick={() => { if (window.confirm(`Delete the version “${version.name}”? This can't be undone.`)) void run(async () => { await removeVersion(design.id, version.id); setVersions(list => list!.filter(({ id }) => id !== version.id)); }, "The version was deleted"); }}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>
      <div className="mt-6 flex justify-end"><Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={busy}>Close</Button></div>
    </Modal>
  );
}

/** Earlier and alternative versions of a saved design. */
export function VersionsButton({ design, forCustomer, className }: { design: Design; forCustomer: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} aria-label="Versions" title="Versions" className={`h-11 px-3 ${className ?? ""}`}><History aria-hidden /> <span className="hidden xl:inline">Versions</span></Button>
      {open && <VersionsDialog design={design} forCustomer={forCustomer} onClose={() => setOpen(false)} />}
    </>
  );
}

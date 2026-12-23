"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { Empty } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { fetchLog, logChange, type LogEntry, type LogKind } from "@/lib/admin-log";
import { useAuth } from "@/lib/auth-context";
import { parseSiteContent, saveSiteContent } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";
import { useLoaded } from "@/lib/use-loaded";
import { Choices, Loading } from "./parts";

const load = () => fetchLog();
const KINDS: { id: LogKind | "all"; label: string }[] = [{ id: "all", label: "Everything" }, { id: "people", label: "People" }, { id: "requests", label: "Requests" }, { id: "furniture", label: "Furniture" }, { id: "content", label: "Site content" }, { id: "messages", label: "Messages" }];

/** Who changed what, and the way back to earlier site content. */
export function HistoryAdmin() {
  const { isAdmin } = useAuth();
  const { content, status, setContent } = useSiteContent();
  const { data, failed, retry } = useLoaded(load, isAdmin);
  const [kind, setKind] = useState<LogKind | "all">("all");
  const [restoring, setRestoring] = useState<LogEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = data?.filter(entry => kind === "all" || entry.kind === kind) ?? [];

  const restore = async () => {
    if (!restoring?.before) return;
    setBusy(true);
    try {
      const now = JSON.stringify(content);
      setContent(await saveSiteContent(parseSiteContent(JSON.parse(restoring.before))));
      await logChange("content", "Put back earlier site content", now);
      setRestoring(null);
      retry();
      toast.success("The earlier site content is back");
    } catch (error) {
      console.error("Error restoring the site content:", error);
      toast.error("The site content wasn't changed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell title="History" description="Who changed what. Entries can't be edited.">
      {!data ? <Loading what="history" failed={failed} onRetry={retry} /> : (
        <>
          <Choices label="Which changes" value={kind} onChange={setKind} options={KINDS} />
          {shown.length === 0 ? <Empty>Changes made by admins appear here.</Empty> : (
            <ol className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
              {shown.map(entry => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-64"><p className="break-words">{entry.text}</p><p className="text-sm text-white/75">{entry.byName}, {new Date(entry.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p></div>
                  {entry.before && status === "ready" && <Button variant="outline" className="h-11" onClick={() => setRestoring(entry)}>Undo this change</Button>}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      {restoring && (
        <Modal title="Put the site content back?" description={`Everything on the Site content page goes back to how it was just before ${new Date(restoring.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}. Later changes are undone too, and you can come back to them here.`} onClose={() => setRestoring(null)} busy={busy}>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setRestoring(null)} disabled={busy}>Cancel</Button>
            <Button size="lg" onClick={restore} disabled={busy}>{busy ? "Saving…" : "Put it back"}</Button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}

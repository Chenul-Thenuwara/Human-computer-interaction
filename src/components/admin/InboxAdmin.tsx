"use client";

import { useState } from "react";
import { Check, Reply, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { Empty } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { logChange } from "@/lib/admin-log";
import { useAuth } from "@/lib/auth-context";
import { fetchInbox, markAnswered, removeMessage, replyAddress, type InboxMessage } from "@/lib/contact-inbox";
import { useLoaded } from "@/lib/use-loaded";
import { Choices, Loading } from "./parts";

/** What visitors wrote on the contact page. */
export function InboxAdmin() {
  const { user, isAdmin } = useAuth();
  const { data, failed, retry, change } = useLoaded(fetchInbox, isAdmin);
  const [show, setShow] = useState<"new" | "answered">("new");
  const [deleting, setDeleting] = useState<InboxMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const name = user?.displayName || "An admin";
  const waiting = data?.filter(({ answeredAt }) => !answeredAt) ?? [], answered = data?.filter(({ answeredAt }) => answeredAt) ?? [];
  const shown = show === "new" ? waiting : answered;

  const mark = async (message: InboxMessage, done: boolean) => {
    try {
      await markAnswered(message.id, done ? name : null);
      change(list => list.map(one => (one.id === message.id ? { ...one, answeredAt: done ? new Date().toISOString() : undefined, answeredBy: done ? name : undefined } : one)));
      toast.success(done ? "Moved to Answered" : "Moved back to To answer");
    } catch (error) {
      console.error("Error changing the message:", error);
      toast.error("The change wasn't saved. Please try again.");
    }
  };
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await removeMessage(deleting.id);
      change(list => list.filter(({ id }) => id !== deleting.id));
      void logChange("messages", `Deleted a message from ${deleting.name}`);
      setDeleting(null);
      toast.success("The message was deleted");
    } catch (error) {
      console.error("Error deleting the message:", error);
      toast.error("The message wasn't deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell title="Messages" description="What visitors wrote on the contact page.">
      {!data ? <Loading what="messages" failed={failed} onRetry={retry} /> : (
        <>
          <Choices label="Which messages" value={show} onChange={setShow} options={[{ id: "new", label: "To answer", count: waiting.length }, { id: "answered", label: "Answered", count: answered.length }]} />
          {shown.length === 0 ? <Empty>{show === "new" ? "Every message has been answered." : "Nothing here yet."}</Empty> : (
            <ul className="space-y-4">
              {shown.map(message => (
                <li key={message.id} className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h2 className="min-w-0 break-words text-lg">{message.subject || "No subject"}</h2>
                    <time dateTime={message.createdAt} className="text-sm text-white/75">{new Date(message.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
                  </div>
                  <p className="break-words text-sm text-white/85">{message.name}, <span className="break-all">{message.email}</span></p>
                  <p className="max-w-3xl whitespace-pre-line break-words">{message.message}</p>
                  {message.answeredAt && <p className="text-sm text-mist">Answered by {message.answeredBy}, {new Date(message.answeredAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button asChild className="h-11"><a href={replyAddress(message)}><Reply aria-hidden /> Reply by email</a></Button>
                    {message.answeredAt
                      ? <Button variant="outline" className="h-11" onClick={() => mark(message, false)}><Undo2 aria-hidden /> Not answered yet</Button>
                      : <Button variant="outline" className="h-11" onClick={() => mark(message, true)}><Check aria-hidden /> Mark as answered</Button>}
                    <Button variant="ghost" className="h-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Delete the message from ${message.name}`} onClick={() => setDeleting(message)}><Trash2 aria-hidden /> Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {deleting && (
        <Modal title="Delete this message?" description={`From ${deleting.name}. This can't be undone.`} onClose={() => setDeleting(null)} busy={busy}>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setDeleting(null)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" size="lg" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete"}</Button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}

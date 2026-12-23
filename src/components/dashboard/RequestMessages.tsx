"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice, Spinner } from "@/components/ui/notice";
import { cn } from "@/components/ui/utils";
import { canAskForChanges, hasNews, markSeen, MAX_MESSAGE, sendMessage, useMessages, useRequest } from "@/lib/request-messages";
import type { DesignRequest, RequestMessage } from "@/types/design";

function Conversation({ request, uid, onClose }: { request: DesignRequest; uid: string; onClose: () => void }) {
  const { messages, failed } = useMessages(request.id);
  const [text, setText] = useState("");
  const [sending, setSending] = useState<RequestMessage["kind"] | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const customer = request.userId === uid;
  const askable = canAskForChanges(request, uid);
  const other = customer ? "Your designer" : request.customerName || "Your customer";

  useEffect(() => {
    if (!messages) return;
    markSeen(request.id, uid);
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, request.id, uid]);

  const send = async (kind: RequestMessage["kind"]) => {
    if (!text.trim() || sending) return;
    setSending(kind);
    try {
      await sendMessage(request, uid, text, kind);
      setText("");
      if (kind === "change") toast.success("Your designer will change the design and send it back to you.");
    } catch (error) {
      console.error("Error sending the message:", error);
      toast.error("Your message wasn't sent. Please try again.");
    } finally {
      setSending(null);
    }
  };

  const close = () => {
    if (!text.trim() || window.confirm("Close without sending your message?")) onClose();
  };

  return (
    <Modal title="Messages" description={customer ? "You and your designer." : `You and ${other}.`} onClose={close} busy={!!sending} className="max-w-xl">
      <div role="log" aria-label="Messages" tabIndex={0} className="mt-5 max-h-[42dvh] min-h-32 overflow-y-auto rounded-xl bg-black/20 p-4">
        {failed ? <Notice tone="error">The messages couldn&apos;t be loaded. Close this window and try again.</Notice>
          : !messages ? <Spinner label="Loading messages" />
          : messages.length === 0 ? <p className="py-6 text-center text-white/75">No messages yet.</p>
          : (
            <ul className="space-y-4">
              {messages.map(message => {
                const mine = message.authorId === uid;
                return (
                  <li key={message.id} className={cn("flex max-w-[85%] flex-col gap-1", mine && "ml-auto items-end")}>
                    <p className="text-sm text-white/75">
                      {mine ? "You" : other}, <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
                    </p>
                    <div className={cn("whitespace-pre-line break-words rounded-2xl px-4 py-3 [overflow-wrap:anywhere]", mine ? "rounded-tr-sm bg-sage text-night" : "rounded-tl-sm bg-white/10")}>
                      {message.kind === "change" && <strong className="block text-sm">Changes asked for</strong>}
                      {message.text}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        <div ref={end} />
      </div>
      <form onSubmit={e => { e.preventDefault(); void send("comment"); }} className="mt-5 space-y-4">
        <Field label="Write a message" hint={askable ? "“Ask for changes” sends the design back to your designer with this message." : undefined}>
          <textarea rows={3} maxLength={MAX_MESSAGE} value={text} onChange={e => setText(e.target.value)} className={fieldClass} />
        </Field>
        <div className="flex flex-wrap justify-end gap-2 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-3 sm:gap-3">
          <Button variant="ghost" size="lg" onClick={close} disabled={!!sending}>Close</Button>
          {askable && <Button variant="outline" size="lg" onClick={() => send("change")} disabled={!text.trim() || !!sending}>{sending === "change" ? "Sending…" : "Ask for changes"}</Button>}
          <Button type="submit" size="lg" disabled={!text.trim() || !!sending}>{sending === "comment" ? "Sending…" : "Send"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Opens the conversation about a request, and shows when there is something new in it. */
export function MessagesButton({ request, uid, compact = false, className }: { request: DesignRequest; uid: string; compact?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const news = !open && hasNews(request, uid);
  return (
    <>
      <Button variant={compact ? "ghost" : "outline"} onClick={() => setOpen(true)} aria-label={news ? "Messages, something new" : "Messages"} className={cn("relative h-11 px-3", className)}>
        <MessageSquare aria-hidden /> <span className={cn(compact && "hidden md:inline")}>{news ? "New message" : "Messages"}</span>
        {news && <span aria-hidden className="absolute -right-1 -top-1 size-3 rounded-full bg-peach" />}
      </Button>
      {open && <Conversation request={request} uid={uid} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The same button beside an open design, for designs that answer a request. */
export function DesignMessages({ requestId, uid }: { requestId: string | undefined; uid: string | undefined }) {
  const request = useRequest(requestId);
  return request && uid ? <MessagesButton request={request} uid={uid} compact /> : null;
}

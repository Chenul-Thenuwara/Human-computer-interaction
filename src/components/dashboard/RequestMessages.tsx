"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice, Spinner } from "@/components/ui/notice";
import { cn } from "@/components/ui/utils";
import type { Design } from "@/lib/design-context";
import { useDesigners } from "@/lib/designers";
import { uploadPhoto } from "@/lib/request-photos";
import { canAskForChanges, pinChoices } from "@/lib/requests";
import { hasNews, markSeen, MAX_MESSAGE, sendMessage, useMessages } from "@/lib/request-messages";
import type { DesignRequest, MessageAbout, RequestMessage } from "@/types/design";
import { PhotoList, PhotoPicker, type Photo } from "./Photos";

interface AboutDesign {
  /** The open design, so a message can be about one of its pieces */
  design?: Design | null;
  /** Shows the piece a message is about */
  onShow?: (about: MessageAbout) => void;
}

export function Conversation({ request, uid, onClose, otherName, design, onShow }: { request: DesignRequest; uid: string; onClose: () => void; otherName?: string } & AboutDesign) {
  const { messages, failed } = useMessages(request.id);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<Photo[]>([]);
  const [about, setAbout] = useState("");
  const pins = useMemo(() => (design ? pinChoices(design) : []), [design]);
  const ready = !!text.trim() || photo.length > 0;
  const [sending, setSending] = useState<RequestMessage["kind"] | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const customer = request.userId === uid;
  const askable = canAskForChanges(request, uid);
  const designers = useDesigners(customer ? [request.designerId] : []);
  const other = customer ? otherName ?? designers.get(request.designerId)?.name ?? "Your designer" : request.customerName || "Your customer";

  useEffect(() => {
    if (!messages) return;
    markSeen(request.id, uid);
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, request.id, uid]);

  const send = async (kind: RequestMessage["kind"]) => {
    if (!ready || sending) return;
    setSending(kind);
    try {
      const [picture] = photo;
      const stored = picture && (typeof picture === "string" ? picture : await uploadPhoto(picture, uid));
      if (stored) setPhoto([stored]);
      await sendMessage(request, uid, text, kind, { photo: stored, about: pins.flatMap(({ choices }) => choices).find(choice => (choice.itemId ?? choice.roomId) === about) });
      setText("");
      setPhoto([]);
      setAbout("");
      if (kind === "change") toast.success("Your designer will change the design and send it back to you.");
    } catch (error) {
      console.error("Error sending the message:", error);
      toast.error("Your message wasn't sent. Please try again.");
    } finally {
      setSending(null);
    }
  };

  const close = () => {
    if (!ready || window.confirm("Close without sending your message?")) onClose();
  };

  return (
    <Modal title="Messages" description={`You and ${other === "Your designer" ? "your designer" : other}.`} onClose={close} busy={!!sending} className="max-w-xl">
      <div role="log" aria-label="Messages" tabIndex={0} className="mt-5 max-h-[34dvh] min-h-28 overflow-y-auto rounded-xl bg-black/20 p-4">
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
                      {message.about && (onShow
                        ? <button type="button" onClick={() => onShow(message.about!)} className="flex min-h-9 items-center gap-1.5 text-left text-sm font-medium underline underline-offset-4"><MapPin className="size-4 shrink-0" aria-hidden />{message.about.label}</button>
                        : <span className="flex items-center gap-1.5 text-sm font-medium"><MapPin className="size-4 shrink-0" aria-hidden />{message.about.label}</span>)}
                      {message.text}
                      {message.photo && <PhotoList photos={[message.photo]} className="mt-2 first:mt-0" />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        <div ref={end} />
      </div>
      <form onSubmit={e => { e.preventDefault(); void send("comment"); }} className="mt-4 space-y-3">
        {pins.length > 0 && (
          <Field label="About">
            <select value={about} onChange={e => setAbout(e.target.value)} className={fieldClass}>
              <option value="">The whole design</option>
              {pins.map(({ room, choices }) => (
                <optgroup key={choices[0].roomId} label={room} className="bg-forest">
                  {choices.map(({ roomId, itemId, label }) => <option key={itemId ?? roomId} value={itemId ?? roomId}>{itemId ? label : `All of ${label}`}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
        )}
        <Field label="Write a message" hint={askable ? "“Ask for changes” sends the design back to your designer with this message." : undefined}>
          <textarea rows={2} maxLength={MAX_MESSAGE} value={text} onChange={e => setText(e.target.value)} className={fieldClass} />
        </Field>
        <div className="flex flex-wrap items-center justify-end gap-2 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-3 sm:gap-3">
          <div className="mr-auto max-sm:basis-full"><PhotoPicker compact photos={photo} onChange={setPhoto} max={1} label="Add a photo" /></div>
          <Button variant="ghost" size="lg" onClick={close} disabled={!!sending}>Close</Button>
          {askable && <Button variant="outline" size="lg" onClick={() => send("change")} disabled={!ready || !!sending}>{sending === "change" ? "Sending…" : "Ask for changes"}</Button>}
          <Button type="submit" size="lg" disabled={!ready || !!sending}>{sending === "comment" ? "Sending…" : "Send"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Opens the conversation about a request, and shows when there is something new in it. */
export function MessagesButton({ request, uid, compact = false, className, design, onShow }: { request: DesignRequest; uid: string; compact?: boolean; className?: string } & AboutDesign) {
  const [open, setOpen] = useState(false);
  const news = !open && hasNews(request, uid);
  return (
    <>
      <Button variant={compact ? "ghost" : "outline"} onClick={() => setOpen(true)} aria-label={news ? "Messages, something new" : "Messages"} className={cn("relative h-11 px-3", className)}>
        <MessageSquare aria-hidden /> <span className={cn(compact && "hidden md:inline")}>{news ? "New message" : "Messages"}</span>
        {news && <span aria-hidden className="absolute -right-1 -top-1 size-3 rounded-full bg-peach" />}
      </Button>
      {open && <Conversation request={request} uid={uid} design={design} onShow={onShow && (about => { setOpen(false); onShow(about); })} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The same button beside an open design, for designs that answer a request. */
export function DesignMessages({ request, uid, ...about }: { request: DesignRequest | null | undefined; uid: string | undefined } & AboutDesign) {
  return request && uid ? <MessagesButton request={request} uid={uid} compact {...about} /> : null;
}

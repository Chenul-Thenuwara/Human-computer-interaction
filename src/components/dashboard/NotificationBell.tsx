"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, MessageSquare, Sofa } from "lucide-react";
import { useDesigners } from "@/lib/designers";
import { isUnseen, noticesFrom, timeAgo, type Notice } from "@/lib/notices";
import { isSent } from "@/lib/requests";
import { useRequests } from "@/lib/use-dashboard-data";
import { useOpenEditor } from "@/lib/use-open-editor";
import { useUserSettings } from "@/lib/user-settings";
import { RequestDetails } from "./RequestDetails";
import { Conversation } from "./RequestMessages";

const SHOWN = 20;
const row = "flex min-h-14 w-full items-start gap-3 rounded-xl px-3 py-3 text-left hover:bg-white/10 focus-visible:bg-white/10";

/** News about someone's requests, on every page of their dashboard. */
export function NotificationBell({ uid, designer }: { uid: string; designer: boolean }) {
  const id = useId();
  const router = useRouter();
  const openEditor = useOpenEditor();
  const { requests } = useRequests(uid, designer ? "designerId" : "userId");
  const people = useDesigners(designer ? [] : requests.map(request => request.designerId));
  const { settings, update } = useUserSettings();
  /** What had been seen before the list was opened, so new things still stand out while reading */
  const [before, setBefore] = useState<string | undefined>();
  const [open, setOpen] = useState<Notice | null>(null);

  const notices = useMemo(() => noticesFrom(requests, uid, who => people.get(who)?.name ?? "Your designer").slice(0, SHOWN), [requests, uid, people]);
  const count = notices.filter(notice => isUnseen(notice, settings.noticesSeenAt)).length;
  const close = () => document.getElementById(id)?.hidePopover();
  // The newest version, as the list can change while the window is open
  const request = open && (requests.find(other => other.id === open.request.id) ?? open.request);

  return (
    <>
      <button type="button" popoverTarget={id} data-tour="bell" aria-label={count ? `Notifications, ${count} new` : "Notifications"} className="relative grid size-11 place-items-center rounded-lg text-white/85 hover:bg-white/10">
        <Bell className="size-4" aria-hidden />
        {count > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-peach px-1 text-xs font-bold text-pine">{count}</span>}
      </button>
      <div
        id={id} popover="auto" aria-label="Notifications"
        onToggle={e => {
          if (e.newState !== "open") return;
          setBefore(settings.noticesSeenAt);
          if (count) update({ noticesSeenAt: new Date().toISOString() });
        }}
        className="fixed inset-auto right-3 top-16 m-0 max-h-[min(70dvh,36rem)] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-white/20 bg-forest p-3 text-white shadow-2xl sm:right-8"
      >
        <h2 className="px-3 pb-2 pt-1 text-xl">Notifications</h2>
        {notices.length === 0 ? <p className="px-3 pb-3 text-white/80">Nothing yet. News about your requests appears here.</p> : (
          <ul>
            {notices.map(notice => {
              const { request: about, kind, text, at } = notice;
              const content = (
                <>
                  <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${isUnseen(notice, before) ? "bg-peach text-pine" : "bg-white/10"}`}>{kind === "message" ? <MessageSquare className="size-4" aria-hidden /> : <Sofa className="size-4" aria-hidden />}</span>
                  <span className="min-w-0"><span className="block break-words">{text}</span><time dateTime={at} className="text-sm text-white/75">{timeAgo(at)}</time></span>
                </>
              );
              return (
                <li key={notice.id}>
                  {!designer && kind === "status" && isSent(about) && about.designId
                    ? <Link href={`/design/view?id=${about.designId}`} onClick={close} className={row}>{content}</Link>
                    : <button type="button" onClick={() => { close(); setOpen(notice); }} className={row}>{content}</button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {open && request && (open.kind === "message"
        ? <Conversation request={request} uid={uid} otherName={designer ? undefined : people.get(request.designerId)?.name} onClose={() => setOpen(null)} />
        : <RequestDetails request={request} uid={uid} onClose={() => setOpen(null)} onStart={() => { setOpen(null); openEditor(null, `?requestId=${request.id}`); }} onEdit={() => { setOpen(null); router.push(`/dashboard?request=${encodeURIComponent(request.id)}`); }} />)}
    </>
  );
}

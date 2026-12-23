"use client";

import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/designers/Avatar";
import { Button } from "@/components/ui/button";
import { useDesigners } from "@/lib/designers";
import { useMeasures } from "@/lib/units";
import { statusLabel, urgency, requestRooms } from "@/lib/requests";
import { floorArea } from "@/lib/shape";
import type { DesignRequest, RequestStatus } from "@/types/design";
import { RequestDetails, RequestFacts } from "./RequestDetails";
import { MessagesButton } from "./RequestMessages";

export const STATUS_COLOURS: Record<RequestStatus, string> = {
  pending: "border-amber-300/50 text-amber-200",
  in_progress: "border-sky-300/50 text-sky-200",
  changes: "border-peach/60 text-peach",
  completed: "border-sage/60 text-mist",
  approved: "border-sage bg-sage text-night",
  declined: "border-white/40 text-white/85",
  cancelled: "border-white/40 text-white/85",
};

interface Props {
  request: DesignRequest;
  uid: string;
  title: string;
  action?: ReactNode;
  onStart?: () => void;
  onEdit?: () => void;
}

export function RequestCard({ request, uid, title, action, onStart, onEdit }: Props) {
  const [open, setOpen] = useState(false);
  const rooms = requestRooms(request);
  const area = rooms.reduce((sum, { room }) => sum + floorArea(room), 0);
  const pressing = urgency(request);
  const designer = request.designerId === uid;
  const measures = useMeasures();
  const who = useDesigners(designer ? [] : [request.designerId]).get(request.designerId);

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-lg">{title}</h3>
          <p className="text-sm text-white/75">Sent {new Date(request.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-sm ${STATUS_COLOURS[request.status] ?? STATUS_COLOURS.pending}`}>{statusLabel(request.status, designer)}</span>
      </div>
      {!designer && <p className="flex items-center gap-3"><Avatar name={who?.name ?? "D"} photoURL={who?.photoURL} className="size-9 text-base" /> {who?.name ?? "Your designer"}</p>}
      {designer && pressing && <p className="font-medium text-peach">{pressing}</p>}
      <p className="text-sm text-white/85">{designer && `${rooms.map(({ name }) => name).join(", ")} · `}{rooms.length} {rooms.length === 1 ? "room" : "rooms"}, {measures.area(area)}</p>
      <RequestFacts request={request} className="text-sm" />
      {request.status === "declined" && request.declineReason
        ? <p className="line-clamp-3 break-words rounded-xl bg-black/20 p-3 text-sm">{request.declineReason}</p>
        : request.specialNotes && <p className="line-clamp-3 break-words rounded-xl bg-black/20 p-3 text-sm text-white/90">{request.specialNotes}</p>}
      <div className="mt-auto flex flex-wrap gap-2">
        {action}
        {designer && request.status === "pending"
          ? <Button className="h-11 basis-full" onClick={() => setOpen(true)}>Look at the request</Button>
          : <Button variant="outline" className="h-11 flex-1" onClick={() => setOpen(true)}>Details</Button>}
        <MessagesButton request={request} uid={uid} className="flex-1" />
      </div>
      {open && <RequestDetails request={request} uid={uid} onClose={() => setOpen(false)} onStart={onStart && (() => { setOpen(false); onStart(); })} onEdit={onEdit && (() => { setOpen(false); onEdit(); })} />}
    </li>
  );
}

/** Declined and cancelled requests, out of the way but not gone. */
export function ClosedRequests({ count, children }: { count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <details className="mt-4 rounded-2xl border border-white/10">
      <summary className="flex min-h-12 cursor-pointer items-center px-5 text-white/85 hover:text-white">Declined and cancelled ({count})</summary>
      <ul className="grid gap-4 p-4 pt-1 md:grid-cols-2 xl:grid-cols-3">{children}</ul>
    </details>
  );
}

import type { ReactNode } from "react";
import { MessagesButton } from "./RequestMessages";
import type { DesignRequest } from "@/types/design";
import { floorArea } from "@/lib/shape";

const STATUS = {
  pending: { label: "Waiting for the designer", className: "border-amber-300/50 text-amber-200" },
  in_progress: { label: "Being designed", className: "border-sky-300/50 text-sky-200" },
  changes: { label: "Changes asked for", className: "border-peach/60 text-peach" },
  completed: { label: "Ready", className: "border-sage/60 text-mist" },
};

export function RequestCard({ request, uid, title, action }: { request: DesignRequest; uid: string; title: string; action?: ReactNode }) {
  const status = STATUS[request.status] ?? STATUS.pending;
  const rooms = request.rooms?.length ? request.rooms.map(({ id, name, room }) => ({ id, name, room })) : request.room ? [{ id: "room", name: "Main Room", room: request.room }] : [];

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-lg">{title}</h3>
          <p className="text-sm text-white/75">Sent {new Date(request.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-sm ${status.className}`}>{status.label}</span>
      </div>
      <ul className="space-y-1 text-sm">
        {rooms.map(({ id, name, room }) => (
          <li key={id} className="flex flex-wrap justify-between gap-x-4">
            <span>{name}</span>
            <span className="text-white/80">{room.outline ? `${floorArea(room).toFixed(1)} m², ${room.outline.length} corners` : `${room.width} × ${room.length} m`}, {room.height} m high</span>
          </li>
        ))}
      </ul>
      {request.specialNotes && <p className="whitespace-pre-line break-words rounded-xl bg-black/20 p-3 text-sm text-white/90">{request.specialNotes}</p>}
      <div className="mt-auto flex flex-wrap gap-2">
        {action}
        <MessagesButton request={request} uid={uid} className="flex-1" />
      </div>
    </li>
  );
}

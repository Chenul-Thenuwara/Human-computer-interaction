"use client";

import { useMemo, useState } from "react";
import { UserRoundCog } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { Empty } from "@/components/dashboard/DashboardShell";
import { PhotoList } from "@/components/dashboard/Photos";
import { STATUS_COLOURS } from "@/components/dashboard/RequestCard";
import { RequestFacts } from "@/components/dashboard/RequestDetails";
import { Avatar } from "@/components/designers/Avatar";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { callServer, failureText } from "@/lib/admin-api";
import { fetchAllRequests, isLate, whoCouldTake } from "@/lib/admin-requests";
import { useAuth } from "@/lib/auth-context";
import { fetchDesigners, type DesignerProfile } from "@/lib/designers";
import { byUrgency, isClosed, isOpen, isSent, requestRooms, urgency } from "@/lib/requests";
import { floorArea } from "@/lib/shape";
import { useMeasures } from "@/lib/units";
import { useLoaded } from "@/lib/use-loaded";
import type { DesignRequest, RequestStatus } from "@/types/design";
import { Choices, Loading } from "./parts";

const load = async () => { const [requests, designers] = await Promise.all([fetchAllRequests(), fetchDesigners()]); return { requests, designers }; };
type Show = "open" | "new" | "late" | "done" | "closed";
const SHOW: { id: Show; label: string; fits: (request: DesignRequest) => boolean }[] = [
  { id: "open", label: "Open", fits: isOpen }, { id: "new", label: "Not answered", fits: ({ status }) => status === "pending" }, { id: "late", label: "Late", fits: request => isLate(request) },
  { id: "done", label: "Finished", fits: isSent }, { id: "closed", label: "Declined and cancelled", fits: isClosed },
];
const LABELS: Record<RequestStatus, string> = { pending: "Not answered yet", in_progress: "Being designed", changes: "Changes asked for", completed: "Sent to the customer", approved: "The customer loves it", declined: "Declined", cancelled: "Cancelled" };
const canMove = ({ status }: DesignRequest) => ["pending", "in_progress", "changes", "declined"].includes(status);

function MoveRequest({ request, designers, requests, onMoved, onClose }: { request: DesignRequest; designers: DesignerProfile[]; requests: DesignRequest[]; onMoved: (designer: DesignerProfile) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choices = whoCouldTake(request, designers, requests);
  const move = async () => {
    const designer = designers.find(({ id }) => id === chosen);
    if (!designer) return;
    setBusy(true);
    setError(null);
    try {
      await callServer(`/api/admin/requests/${encodeURIComponent(request.id)}`, "PATCH", { designerId: chosen });
      onMoved(designer);
    } catch (problem) {
      console.error("Error moving the request:", problem);
      setError(failureText(problem, "The request wasn't moved. Please try again."));
      setBusy(false);
    }
  };
  return (
    <Modal title="Give it to another designer" description={`${request.customerName || "The customer"} is told who takes over.${request.designId ? " The design that was started goes along." : ""}`} onClose={onClose} busy={busy} className="max-w-xl">
      {choices.length === 0 ? <p className="mt-6">There is no other designer. Invite one on the Users page.</p> : (
        <fieldset className="mt-6">
          <legend className="sr-only">New designer</legend>
          <ul className="space-y-2">
            {choices.map(({ designer: { id, name, photoURL, available }, matches, load: { open, late } }) => (
              <li key={id}>
                <label className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border p-3 hover:bg-white/10 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-peach ${chosen === id ? "border-peach bg-white/10" : "border-white/20"}`}>
                  <Avatar name={name} photoURL={photoURL} className="size-10 text-base" />
                  <span className="min-w-0 flex-1"><span className="block break-words">{name}</span><span className="block text-sm text-white/80">{open === 0 ? "Nothing open" : `${open} open${late ? `, ${late} late` : ""}`}{matches.length > 0 && ` · works in ${matches.join(", ")}`}{!available && " · takes no new requests"}</span></span>
                  <input type="radio" name="designer" value={id} checked={chosen === id} onChange={() => setChosen(id)} className="size-5 accent-peach" />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="ghost" size="lg" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="lg" onClick={move} disabled={busy || !chosen}>{busy ? "Moving…" : "Give it to them"}</Button>
      </div>
    </Modal>
  );
}

/** Every request, who works on it, and a way to give it to someone else. */
export function RequestsAdmin() {
  const { isAdmin } = useAuth();
  const measures = useMeasures();
  const { data, failed, retry, change } = useLoaded(load, isAdmin);
  const [show, setShow] = useState<Show>(() => { const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("show"); return SHOW.find(({ id }) => id === asked)?.id ?? "open"; });
  const [search, setSearch] = useState("");
  const [opened, setOpened] = useState<DesignRequest | null>(null);
  const [moving, setMoving] = useState<DesignRequest | null>(null);
  const names = useMemo(() => new Map(data?.designers.map(designer => [designer.id, designer])), [data]);
  const nameOf = (id: string) => names.get(id)?.name ?? "A former designer";
  const wanted = search.trim().toLowerCase();
  const fits = SHOW.find(({ id }) => id === show)!.fits;
  const shown = (data?.requests ?? []).filter(fits).filter(request => `${request.customerName} ${nameOf(request.designerId)} ${request.style ?? ""}`.toLowerCase().includes(wanted));
  if (show === "open" || show === "late" || show === "new") shown.sort(byUrgency);

  return (
    <AdminShell title="Requests" description="What customers asked for, and who works on it.">
      {!data ? <Loading what="requests" failed={failed} onRetry={retry} /> : (
        <>
          <div className="space-y-4">
            <Choices label="Which requests" value={show} onChange={setShow} options={SHOW.map(({ id, label, fits: match }) => ({ id, label, count: data.requests.filter(match).length }))} />
            <input type="search" aria-label="Search requests" placeholder="Search by customer, designer or style" value={search} onChange={e => setSearch(e.target.value)} className={`${fieldClass} max-w-md`} />
          </div>
          {shown.length === 0 ? <Empty>{wanted ? `Nothing matches “${search.trim()}”.` : "There are no requests here."}</Empty> : (
            <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
              {shown.map(request => {
                const pressing = urgency(request), rooms = requestRooms(request);
                return (
                  <li key={request.id} className="grid gap-x-6 gap-y-3 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] lg:items-center">
                    <div className="min-w-0">
                      <h2 className="break-words text-lg">{request.customerName || "Customer"}</h2>
                      <p className="text-sm text-white/80">{rooms.length} {rooms.length === 1 ? "room" : "rooms"}, {measures.area(rooms.reduce((sum, { room }) => sum + floorArea(room), 0))} · sent {new Date(request.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>
                    </div>
                    <div className="min-w-0 space-y-1 text-sm">
                      <p className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-3 py-0.5 ${STATUS_COLOURS[request.status] ?? STATUS_COLOURS.pending}`}>{LABELS[request.status] ?? request.status}</span>{pressing && <span className="font-medium text-peach">{pressing}</span>}</p>
                      <p className="break-words text-white/85">{nameOf(request.designerId)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <Button variant="outline" className="h-11" aria-label={`Details of ${request.customerName || "this request"}`} onClick={() => setOpened(request)}>Details</Button>
                      {canMove(request) && <Button variant="outline" className="h-11" aria-label={`Give the request of ${request.customerName || "this customer"} to another designer`} onClick={() => setMoving(request)}><UserRoundCog aria-hidden /> Move</Button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {opened && (
        <Modal title={opened.customerName || "Request"} description={`${LABELS[opened.status]} · ${nameOf(opened.designerId)}`} onClose={() => setOpened(null)} className="max-w-2xl">
          <div className="mt-6 space-y-5">
            <RequestFacts request={opened} />
            <p>{requestRooms(opened).map(({ name, room }) => `${name}, ${measures.size(room.width, room.length)}`).join(" · ")}</p>
            <p className="whitespace-pre-line break-words rounded-xl bg-black/20 p-4">{opened.specialNotes || "No notes."}</p>
            {opened.declineReason && <p className="break-words"><span className="text-white/75">Declined because: </span>{opened.declineReason}</p>}
            <PhotoList photos={opened.photos} />
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setOpened(null)}>Close</Button>
            {canMove(opened) && <Button size="lg" onClick={() => { setMoving(opened); setOpened(null); }}>Give it to another designer</Button>}
          </div>
        </Modal>
      )}
      {moving && data && (
        <MoveRequest request={moving} designers={data.designers} requests={data.requests} onClose={() => setMoving(null)} onMoved={designer => {
          change(now => ({ ...now, requests: now.requests.map(request => (request.id === moving.id ? { ...request, designerId: designer.id, ...(request.status === "declined" && { status: "pending" as const }) } : request)) }));
          setMoving(null);
          toast.success(`${designer.name} has the request now`);
        }} />
      )}
    </AdminShell>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { DesignPicture } from "@/components/design/DesignPicture";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { formatMoney } from "@/lib/estimate";
import { normalizeDesign } from "@/lib/normalize-design";
import { acceptRequest, canCancel, cancelRequest, dayKey, declineRequest, formatDay, isClosed, isDay, isOpen, removeRequest, requestRooms, setDueDate, statusLabel } from "@/lib/requests";
import { floorArea } from "@/lib/shape";
import { useMeasures } from "@/lib/units";
import { useMoney } from "@/lib/use-money";
import type { DesignRequest } from "@/types/design";
import { PhotoList } from "./Photos";

/** What the customer asked for, on one or more lines. */
export function RequestFacts({ request, className = "" }: { request: DesignRequest; className?: string }) {
  const money = useMoney();
  const facts = [
    { label: "Needed by", value: isDay(request.neededBy) && formatDay(request.neededBy) },
    { label: "Expected", value: isDay(request.dueDate) && isOpen(request) && formatDay(request.dueDate) },
    { label: "Budget", value: !!request.budget && formatMoney(request.budget, money) },
    { label: "Style", value: request.style },
    { label: "Chosen", value: request.status === "approved" && request.chosenOption },
  ].filter(({ value }) => value);
  if (!facts.length) return null;
  return (
    <dl className={`flex flex-wrap gap-x-6 gap-y-2 ${className}`}>
      {facts.map(({ label, value }) => <div key={label}><dt className="text-sm text-white/75">{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

interface Props {
  request: DesignRequest;
  uid: string;
  onClose: () => void;
  /** Opens the editor, for the designer */
  onStart?: () => void;
  /** Opens the form with this request in it, for the customer */
  onEdit?: () => void;
}

/** Everything about a request, with what each side can do about it. */
export function RequestDetails({ request, uid, onClose, onStart, onEdit }: Props) {
  const designer = request.designerId === uid;
  const measures = useMeasures();
  const [step, setStep] = useState<"look" | "decline" | "cancel">("look");
  const [due, setDue] = useState(request.dueDate ?? request.neededBy ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const rooms = requestRooms(request);
  const { rooms: placed } = normalizeDesign({ id: "", name: "", customerName: "", createdAt: "", updatedAt: "", rooms });

  const run = async (action: () => Promise<unknown>, done: string, failed: string, after = onClose) => {
    setBusy(true);
    try {
      await action();
      if (done) toast.success(done);
      after();
    } catch (error) {
      console.error(failed, error);
      toast.error(failed);
      setBusy(false);
    }
  };

  if (step === "decline") {
    return (
      <Modal title="Decline this request?" description={`${request.customerName || "Your customer"} sees your reason and can ask another designer.`} onClose={() => setStep("look")} busy={busy}>
        <form onSubmit={e => { e.preventDefault(); void run(() => declineRequest(request.id, reason), "The request was declined", "The request wasn't declined. Please try again."); }} className="mt-5 space-y-5">
          <Field label="Your reason"><textarea autoFocus required rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="I'm fully booked until March." className={fieldClass} /></Field>
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" size="lg" onClick={() => setStep("look")} disabled={busy}>Go back</Button>
            <Button type="submit" variant="destructive" size="lg" disabled={busy || !reason.trim()}>Decline request</Button>
          </div>
        </form>
      </Modal>
    );
  }

  if (step === "cancel") {
    return (
      <Modal title="Cancel this request?" description={request.status === "pending" ? "Your designer hasn't started yet." : "Your designer has started, and will stop working on it. This can't be undone."} onClose={() => setStep("look")} busy={busy}>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="ghost" size="lg" onClick={() => setStep("look")} disabled={busy}>Keep it</Button>
          <Button variant="destructive" size="lg" disabled={busy} onClick={() => run(() => cancelRequest(request.id), "Your request was cancelled", "Your request wasn't cancelled. Please try again.")}>Cancel request</Button>
        </div>
      </Modal>
    );
  }

  const accept = (e: FormEvent) => {
    e.preventDefault();
    void run(() => acceptRequest(request.id, due), "", "The request wasn't accepted. Please try again.", onStart);
  };

  return (
    <Modal title={designer ? request.customerName || "Customer request" : "Your request"} description={`${statusLabel(request.status, designer)}. Sent ${new Date(request.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}.`} onClose={onClose} busy={busy} className="max-w-2xl">
      <div className="mt-5 space-y-6">
        {request.declineReason && request.status === "declined" && <p className="whitespace-pre-line break-words rounded-xl border border-white/20 p-4"><strong className="block font-medium">Why it was declined</strong>{request.declineReason}</p>}
        {rooms.length > 0 && <DesignPicture rooms={placed} className="h-56 w-full rounded-xl" />}
        <ul className="divide-y divide-white/10 border-y border-white/10">
          {rooms.map(({ id, name, room, furniture }) => (
            <li key={id} className="flex flex-wrap justify-between gap-x-4 py-2">
              <span>{name}</span>
              <span className="text-white/80">{room.outline ? `${room.outline.length} corners` : measures.size(room.width, room.length)}, {measures.area(floorArea(room), 1)}, {measures.length(room.height)} high{furniture.length > 0 && `, ${furniture.length} ${furniture.length === 1 ? "piece" : "pieces"}`}</span>
            </li>
          ))}
        </ul>
        <RequestFacts request={request} />
        {request.specialNotes && <div><h3 className="mb-1 text-sm text-white/75">Notes</h3><p className="whitespace-pre-line break-words">{request.specialNotes}</p></div>}
        {!!request.photos?.length && <div><h3 className="mb-2 text-sm text-white/75">Photos</h3><PhotoList photos={request.photos} /></div>}

        {designer && request.status === "pending" && (
          <form onSubmit={accept} className="space-y-5 border-t border-white/10 pt-5">
            <Field label="When do you expect to finish? (optional)" hint="Your customer sees this day. You can change it later.">
              <input type="date" min={dayKey(new Date())} value={due} onChange={e => setDue(e.target.value)} className={`${fieldClass} [color-scheme:dark] sm:max-w-60`} />
            </Field>
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="outline" size="lg" onClick={() => setStep("decline")} disabled={busy}>Decline</Button>
              <Button type="submit" size="lg" disabled={busy}>{busy ? "Opening…" : "Accept and start"}</Button>
            </div>
          </form>
        )}
        {designer && isOpen(request) && request.status !== "pending" && (
          <form onSubmit={e => { e.preventDefault(); void run(() => setDueDate(request.id, due), "Your customer sees the new day", "The day wasn't saved. Please try again."); }} className="flex flex-wrap items-end gap-3 border-t border-white/10 pt-5">
            <Field label="Expected to be finished" className="min-w-52 flex-1 sm:max-w-60"><input type="date" value={due} onChange={e => setDue(e.target.value)} className={`${fieldClass} [color-scheme:dark]`} /></Field>
            <Button type="submit" variant="outline" size="lg" className="h-12" disabled={busy || due === (request.dueDate ?? "")}>Save day</Button>
          </form>
        )}
        {!designer && (canCancel(request) || isClosed(request)) && (
          <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
            {canCancel(request) && <Button variant="ghost" size="lg" onClick={() => setStep("cancel")}>Cancel request</Button>}
            {isClosed(request) && <Button variant="ghost" size="lg" disabled={busy} onClick={() => run(() => removeRequest(request.id), "Removed from your list", "It wasn't removed. Please try again.")}>Remove from my list</Button>}
            {onEdit && (request.status === "pending" || isClosed(request)) && <Button size="lg" onClick={onEdit}>{request.status === "pending" ? "Change request" : "Ask another designer"}</Button>}
          </div>
        )}
      </div>
    </Modal>
  );
}

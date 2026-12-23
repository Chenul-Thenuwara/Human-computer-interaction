"use client";

import { useEffect, useState, type FormEvent } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import type { User } from "firebase/auth";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Layout2D } from "@/components/design/Layout2D";
import { RoomTabs } from "@/components/design/RoomTabs";
import { UndoButtons } from "@/components/design/UndoButtons";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { DesignProvider, useDesign, type Design } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { emptyRoom, newDesign } from "@/lib/new-design";
import { changeRequest, createRequest, dayKey, isDay, MAX_PHOTOS, removeRequest, requestRooms, STYLES } from "@/lib/requests";
import { uploadPhoto } from "@/lib/request-photos";
import { useMyDesigns } from "@/lib/use-dashboard-data";
import { useMoney } from "@/lib/use-money";
import type { DesignRequest } from "@/types/design";
import { PhotoPicker, type Photo } from "./Photos";

interface Designer { id: string; name: string }
interface Props {
  user: User;
  onClose: () => void;
  /** A request to change, or one that was declined and goes to another designer */
  from?: DesignRequest;
}

const STEPS = ["Your rooms", "Your wishes", "Your designer"];

function RequestForm({ user, onClose, from }: Props) {
  const { currentDesign, setCurrentDesign } = useDesign();
  const { designs } = useMyDesigns(user.uid);
  const money = useMoney();
  // Only a request nobody has answered can be changed. Any other becomes a new one
  const changing = from?.status === "pending" ? from : undefined;
  const steps = changing ? STEPS.slice(0, 2) : STEPS;
  const [step, setStep] = useState(0);
  const [designers, setDesigners] = useState<Designer[] | null>(null);
  const [designer, setDesigner] = useState("");
  const [source, setSource] = useState("");
  const [name, setName] = useState(from?.customerName || user.displayName || "");
  const [notes, setNotes] = useState(from?.specialNotes ?? "");
  const [style, setStyle] = useState(from?.style ?? "");
  const [budget, setBudget] = useState(from?.budget ? String(from.budget) : "");
  const [neededBy, setNeededBy] = useState(from?.neededBy ?? "");
  const [photos, setPhotos] = useState<Photo[]>(from?.photos ?? []);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    getDocs(query(collection(db, "users"), where("role", "==", "designer")))
      .then(snapshot => {
        const found = snapshot.docs
          .filter(d => d.data().status !== "inactive" && !(from?.status === "declined" && d.id === from.designerId))
          .map(d => ({ id: d.id, name: d.data().displayName || "Designer" }));
        setDesigners(found);
        if (found.length === 1) setDesigner(found[0].id);
      })
      .catch(problem => {
        console.error("Error fetching designers:", problem);
        setDesigners([]);
        setError("The list of designers couldn't be loaded. Close this window and try again.");
      });
  }, [from]);

  useEffect(() => {
    if (currentDesign) return;
    const rooms = from ? requestRooms(from) : [];
    setCurrentDesign(newDesign({ name: "New request", rooms: rooms.length ? rooms : [emptyRoom()], roof: from?.roof ?? undefined, outdoor: from?.outdoor ?? undefined }));
  }, [currentDesign, setCurrentDesign, from]);

  const drawn = !!currentDesign && currentDesign.updatedAt !== currentDesign.createdAt;
  const close = () => {
    if (!(touched || drawn) || window.confirm(changing ? "Close without saving your changes?" : "Close without sending this request?")) onClose();
  };

  const startFrom = (id: string) => {
    if (drawn && !window.confirm("Replace the rooms you drew here?")) return;
    const chosen: Design | undefined = designs.find(design => design.id === id);
    setSource(id);
    setTouched(true);
    setCurrentDesign(newDesign({ name: "New request", rooms: chosen?.rooms ?? [emptyRoom()], roof: chosen?.roof, outdoor: chosen?.outdoor }));
  };

  const go = (next: number) => { setError(null); setStep(next); };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (step < steps.length - 1) return go(step + 1);
    if (!currentDesign || (!changing && !designer)) return;
    setError(null);
    setSending(true);
    try {
      const stored: string[] = [];
      for (const photo of photos) stored.push(typeof photo === "string" ? photo : await uploadPhoto(photo, user.uid));
      setPhotos(stored);
      const wishes = {
        customerName: name.trim(), specialNotes: notes.trim(), style: style.trim() || undefined, budget: Math.round(Number(budget)) || undefined, neededBy: isDay(neededBy) ? neededBy : undefined,
        photos: stored, rooms: currentDesign.rooms, roof: currentDesign.roof, outdoor: currentDesign.outdoor,
      };
      if (changing) {
        await changeRequest(changing.id, wishes);
        toast.success("Your request was changed");
      } else {
        await createRequest(user.uid, designer, wishes);
        // The new request takes the place of the one that was declined or cancelled
        if (from) await removeRequest(from.id).catch(problem => console.warn("The old request stays in the list:", problem));
        toast.success("Your request was sent");
      }
      onClose();
    } catch (problem) {
      console.error("Error sending the request:", problem);
      setError(photos.some(photo => typeof photo !== "string") ? "Your request wasn't sent. One of the photos may be in a format this browser can't open: remove it, or try again." : "Your request wasn't sent. Please try again.");
      setSending(false);
    }
  };

  const buttons = (
    <div className="flex flex-wrap justify-end gap-3">
      <Button type="button" variant="ghost" size="lg" className="h-12" onClick={step ? () => go(step - 1) : close} disabled={sending}>{step ? "Back" : "Cancel"}</Button>
      {step === 0
        ? <Button type="button" size="lg" className="h-12" onClick={() => go(1)}>Next: your wishes</Button>
        : <Button type="submit" size="lg" className="h-12" disabled={sending || (step === 2 && !designers?.length)}>{sending ? "Sending…" : step < steps.length - 1 ? "Next: your designer" : changing ? "Save changes" : "Send request"}</Button>}
    </div>
  );

  return (
    <Modal title={changing ? "Change your request" : "Request a design"} description={changing ? "Your designer sees the new version." : "A designer will furnish your rooms and send them back in 3D."} onClose={close} busy={sending} className="max-w-6xl">
      <ol className="mt-5 grid gap-2 border-b border-white/15 pb-5 text-sm sm:text-base" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className={`flex items-center gap-2 max-sm:flex-col max-sm:text-center ${i === step ? "text-white" : "text-white/75"}`}>
            <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${i === step ? "bg-peach text-pine" : i < step ? "bg-sage text-night" : "border border-white/40"}`}>{i < step ? <Check className="size-4" /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="mt-5 space-y-5">
          {designs.length > 0 && !changing && (
            <Field label="Start from" className="max-w-md">
              <select value={source} onChange={e => startFrom(e.target.value)} className={fieldClass}>
                <option value="">An empty room</option>
                {designs.map(design => <option key={design.id} value={design.id}>{design.name || "Untitled Design"}</option>)}
              </select>
            </Field>
          )}
          <div className="overflow-hidden rounded-2xl border border-white/15">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black/20 px-3 py-1">
              <h3 className="text-lg">Your rooms</h3>
              <div className="flex min-w-0 max-w-full items-center"><UndoButtons /><RoomTabs withImport /></div>
            </div>
            <div className="h-[min(60dvh,640px)]"><Layout2D mode="builder" /></div>
          </div>
          {buttons}
        </div>
      )}

      {step > 0 && (
        <form onSubmit={send} onChange={() => setTouched(true)} className="mt-5 space-y-6">
          {step === 1 && (
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Your name"><input required autoComplete="name" maxLength={80} value={name} onChange={e => setName(e.target.value)} className={fieldClass} /></Field>
              <Field label="Style you like (optional)">
                <input list="request-styles" maxLength={60} value={style} onChange={e => setStyle(e.target.value)} placeholder="Pick one or write your own" className={fieldClass} />
                <datalist id="request-styles">{STYLES.map(option => <option key={option} value={option} />)}</datalist>
              </Field>
              <Field label={`Budget in ${money.currency} (optional)`} hint="For the furniture. Your designer sees how close the design comes to it.">
                <input type="number" inputMode="numeric" min={0} max={1e12} step="any" value={budget} onChange={e => setBudget(e.target.value)} className={fieldClass} />
              </Field>
              <Field label="Needed by (optional)"><input type="date" min={dayKey(new Date())} value={neededBy} onChange={e => setNeededBy(e.target.value)} className={`${fieldClass} [color-scheme:dark]`} /></Field>
              <Field label="Notes for the designer (optional)" className="md:col-span-2">
                <textarea rows={4} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Colours you like, who uses the room, what has to stay…" className={fieldClass} />
              </Field>
              <fieldset className="md:col-span-2">
                <legend className="mb-2 text-sm text-white/80">Photos of your rooms, or of something you like (optional)</legend>
                <PhotoPicker photos={photos} onChange={next => { setPhotos(next); setTouched(true); }} max={MAX_PHOTOS} />
              </fieldset>
            </div>
          )}
          {step === 2 && (
            <Field label="Designer" hint={designers?.length === 0 && !error ? "No designers are available right now. Please try again later." : undefined}>
              <select required value={designer} onChange={e => setDesigner(e.target.value)} disabled={!designers?.length} className={fieldClass}>
                <option value="" disabled>{designers === null ? "Loading…" : "Choose a designer"}</option>
                {designers?.map(({ id, name: label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </Field>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          {buttons}
        </form>
      )}
    </Modal>
  );
}

/** Has its own design, so drawing rooms here never touches one open in the editor. */
export function NewRequestDialog(props: Props) {
  return <DesignProvider><RequestForm {...props} /></DesignProvider>;
}

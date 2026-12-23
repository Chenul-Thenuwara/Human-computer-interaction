"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDoc, collection, getDocs, query, where } from "firebase/firestore";
import type { User } from "firebase/auth";
import { toast } from "sonner";
import { Layout2D } from "@/components/design/Layout2D";
import { RoomTabs } from "@/components/design/RoomTabs";
import { UndoButtons } from "@/components/design/UndoButtons";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { DesignProvider, useDesign } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { toFirestoreData } from "@/lib/firestore-data";
import { formatPrice } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";
import type { DesignRequest } from "@/types/design";

interface Designer { id: string; name: string }

function RequestForm({ user, onClose }: { user: User; onClose: () => void }) {
  const { currentDesign, setCurrentDesign } = useDesign();
  const { content } = useSiteContent();
  const [designers, setDesigners] = useState<Designer[] | null>(null);
  const [designer, setDesigner] = useState("");
  const [name, setName] = useState(user.displayName ?? "");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startedAt] = useState(() => new Date().toISOString());
  const price = formatPrice(content.requestPrice, content.currency);

  useEffect(() => {
    getDocs(query(collection(db, "users"), where("role", "==", "designer")))
      .then(snapshot => {
        const found = snapshot.docs
          .filter(d => d.data().status !== "inactive")
          .map(d => ({ id: d.id, name: d.data().displayName || d.data().email?.split("@")[0] || "Designer" }));
        setDesigners(found);
        if (found.length === 1) setDesigner(found[0].id);
      })
      .catch(problem => {
        console.error("Error fetching designers:", problem);
        setDesigners([]);
        setError("The list of designers couldn't be loaded. Close this window and try again.");
      });
  }, []);

  useEffect(() => {
    if (currentDesign) return;
    setCurrentDesign({
      id: "new-request", name: "New request", customerName: "",
      rooms: [{ id: "default", name: "Main Room", room: { width: 5, length: 4, height: 2.7, wallColor: "#FFFFFF", floorColor: "#D4A574", floorMaterial: "laminate_floor_02", position: { x: 0, z: 0 } }, furniture: [] }],
      createdAt: startedAt, updatedAt: startedAt,
    });
  }, [currentDesign, setCurrentDesign, startedAt]);

  const close = () => {
    const changed = !!notes.trim() || (!!currentDesign && currentDesign.updatedAt !== startedAt);
    if (!changed || window.confirm("Close without sending this request?")) onClose();
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentDesign || !designer) return;
    setError(null);
    setSending(true);
    const now = new Date().toISOString();
    const request: Omit<DesignRequest, "id"> = {
      userId: user.uid, designerId: designer, customerName: name.trim(), specialNotes: notes.trim(),
      rooms: currentDesign.rooms, status: "pending", createdAt: now, updatedAt: now,
    };
    try {
      await addDoc(collection(db, "design_requests"), toFirestoreData(request));
      toast.success("Your request was sent");
      onClose();
    } catch (problem) {
      console.error("Error creating request:", problem);
      setError("Your request wasn't sent. Please try again.");
      setSending(false);
    }
  };

  return (
    <Modal
      title="Request a design"
      description={price ? `A design costs ${price}. Your designer will arrange payment with you.` : "A designer will furnish your rooms and send you a 3D view."}
      onClose={close}
      busy={sending}
      className="max-w-6xl"
    >
      <form onSubmit={send} className="mt-6 space-y-6">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Your name"><input required autoComplete="name" maxLength={80} value={name} onChange={e => setName(e.target.value)} className={fieldClass} /></Field>
          <Field label="Designer" hint={designers?.length === 0 && !error ? "No designers are available right now. Please try again later." : undefined}>
            <select required value={designer} onChange={e => setDesigner(e.target.value)} disabled={!designers?.length} className={fieldClass}>
              <option value="" disabled>{designers === null ? "Loading…" : "Choose a designer"}</option>
              {designers?.map(({ id, name: label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
          <Field label="Notes for the designer (optional)" className="md:col-span-2">
            <textarea rows={3} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Colours you like, who uses the room, your budget…" className={fieldClass} />
          </Field>
        </div>
        <div className="overflow-hidden rounded-2xl border border-white/15">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black/20 px-3 py-1">
            <h3 className="text-lg">Your rooms</h3>
            <div className="flex min-w-0 max-w-full items-center"><UndoButtons /><RoomTabs /></div>
          </div>
          <div className="h-[min(70dvh,640px)]"><Layout2D mode="builder" /></div>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" size="lg" className="h-12" onClick={close} disabled={sending}>Cancel</Button>
          <Button type="submit" size="lg" className="h-12" disabled={sending || !designers?.length}>{sending ? "Sending…" : "Send request"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Has its own design, so drawing rooms here never touches one open in the editor. */
export function NewRequestDialog(props: { user: User; onClose: () => void }) {
  return <DesignProvider><RequestForm {...props} /></DesignProvider>;
}

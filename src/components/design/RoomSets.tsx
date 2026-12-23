"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/lib/auth-context";
import type { FurnitureItem, RoomData } from "@/lib/design-context";
import { fetchRoomSets, fitSet, loadStarters, removeRoomSet, saveRoomSet, starterImage, starterSet, type RoomSet } from "@/lib/room-sets";
import { RoomPlanPreview } from "./RoomPlanPreview";

/** The drawing of a set, as a room of its own */
const asRoom = (set: RoomSet): RoomData => ({ id: set.id, name: set.name, room: { width: set.width, length: set.length, height: 2.7, wallColor: "#EDE8DF", floorColor: "#B08D6A" }, furniture: set.furniture });

/** Furniture that is placed all at once: the person's own sets, and those that come with the app. */
export function RoomSets({ data, onPlace }: { data: RoomData; onPlace: (furniture: FurnitureItem[], name: string) => void }) {
  const uid = useAuth().user?.uid;
  const [ready, setReady] = useState<RoomSet[]>([]);
  const [own, setOwn] = useState<RoomSet[]>([]);
  const [asking, setAsking] = useState<RoomSet | "save" | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    loadStarters().then(found => { if (active) setReady(found.map(starterSet)); }).catch(error => console.warn("Could not load the sets:", error));
    if (uid) fetchRoomSets(uid).then(found => { if (active) setOwn(found); }).catch(error => { console.error("Error loading your sets:", error); if (active) toast.error("Your own sets couldn't be loaded."); });
    return () => { active = false; };
  }, [uid]);

  const place = (set: RoomSet, replace: boolean) => {
    const added = fitSet(set, data.room);
    onPlace(replace ? added : [...data.furniture, ...added], set.name);
    setAsking(null);
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!uid || !name.trim()) return;
    setBusy(true);
    try {
      const added = await saveRoomSet(uid, name, data);
      setOwn(list => [added, ...list]);
      setAsking(null);
      toast.success(`${added.name} is in your sets`);
    } catch (error) {
      console.error("Error saving the set:", error);
      toast.error("The set wasn't saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (set: RoomSet) => {
    if (!window.confirm(`Delete the set “${set.name}”? Rooms that use it stay as they are.`)) return;
    try {
      await removeRoomSet(set.id);
      setOwn(list => list.filter(({ id }) => id !== set.id));
    } catch (error) {
      console.error("Error deleting the set:", error);
      toast.error("The set wasn't deleted. Please try again.");
    }
  };

  const list = (title: string, sets: RoomSet[], mine: boolean) => sets.length > 0 && (
    <section>
      <h3 className="mb-2 text-sm font-medium text-peach">{title}</h3>
      <ul className="space-y-2">
        {sets.map(set => (
          <li key={set.id} className="flex items-center rounded-xl border border-white/15 bg-white/5 transition-colors hover:border-peach/60 hover:bg-white/10">
            <button type="button" aria-label={`Add the set ${set.name}`} onClick={() => (data.furniture.length ? setAsking(set) : place(set, true))} className="flex min-w-0 flex-1 items-center gap-3 p-2.5 text-left">
              {mine ? <RoomPlanPreview rooms={[asRoom(set)]} className="h-16 w-20 shrink-0 rounded-lg bg-black/20 p-1" /> : <Image src={starterImage(set.id)} alt="" width={160} height={120} className="h-16 w-20 shrink-0 rounded-lg object-cover" />}
              <span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm font-medium">{set.name}</span><span className="block text-xs text-white/75">{set.furniture.length} {set.furniture.length === 1 ? "piece" : "pieces"}</span></span>
              {!mine && <Plus className="size-5 shrink-0 text-white/80" aria-hidden />}
            </button>
            {mine && <Button type="button" variant="ghost" size="icon" aria-label={`Delete the set ${set.name}`} title="Delete" onClick={() => remove(set)} className="mr-1 size-11 text-red-300 hover:bg-red-500/10 hover:text-red-200"><Trash2 /></Button>}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-white/80">Everything a room needs in one go, fitted to its size.</p>
      {uid && <Button type="button" variant="outline" className="h-11 w-full" disabled={!data.furniture.length} title={data.furniture.length ? undefined : "Place some furniture first"} onClick={() => { setName(data.name); setAsking("save"); }}>Save this room as a set</Button>}
      {list("My sets", own, true)}
      {list("Ready to use", ready, false)}
      {asking === "save" && (
        <Modal title="Save as a set" description={`The ${data.furniture.length} ${data.furniture.length === 1 ? "piece" : "pieces"} in ${data.name}, to use again in any design.`} onClose={() => setAsking(null)} busy={busy}>
          <form onSubmit={save} className="mt-5 space-y-5">
            <Field label="Name"><input autoFocus required maxLength={40} value={name} onChange={e => setName(e.target.value)} className={fieldClass} /></Field>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" size="lg" onClick={() => setAsking(null)} disabled={busy}>Cancel</Button>
              <Button type="submit" size="lg" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save the set"}</Button>
            </div>
          </form>
        </Modal>
      )}
      {asking && asking !== "save" && (
        <Modal title={`Add ${asking.name}`} description={`${data.name} has furniture already. Undo brings everything back.`} onClose={() => setAsking(null)}>
          <div className="mt-6 grid gap-3">
            <Button type="button" size="lg" onClick={() => place(asking, true)}>Replace what is there</Button>
            <Button type="button" size="lg" variant="outline" onClick={() => place(asking, false)}>Add it to what is there</Button>
            <Button type="button" size="lg" variant="ghost" onClick={() => setAsking(null)}>Cancel</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

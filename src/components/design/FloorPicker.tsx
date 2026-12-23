"use client";

import { useState } from "react";
import { Copy, Layers, Plus, Trash2 } from "lucide-react";
import { useDesign } from "@/lib/design-context";
import { levelCount, levelName, MAX_LEVELS, roomsOn } from "@/lib/levels";
import { isCustomersRoom } from "@/lib/requests";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

/** Chooses, copies, adds and deletes the floors of the building. */
export function FloorPicker() {
  const { currentDesign, level, setLevel, addFloor, deleteFloor } = useDesign();
  const [open, setOpen] = useState(false);
  const [copies, setCopies] = useState(1);
  if (!currentDesign) return null;
  const count = levelCount(currentDesign.rooms);
  const room = MAX_LEVELS - count;
  const run = (action: () => void) => { action(); setOpen(false); };

  return (
    <div className="flex shrink-0 items-center">
      <select aria-label="Floor" value={level} onChange={e => setLevel(Number(e.target.value))} className="h-11 rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white [&>option]:bg-forest">
        {Array.from({ length: count }, (_, i) => <option key={i} value={i}>{levelName(i)}</option>)}
      </select>
      <Button type="button" variant="ghost" size="icon" aria-label="Add or delete floors" title="Add or delete floors" onClick={() => { setCopies(1); setOpen(true); }} className="size-11"><Layers /></Button>
      {open && (
        <Modal title="Floors" description={`This building has ${count} ${count === 1 ? "floor" : "floors"}.`} onClose={() => setOpen(false)}>
          <div className="mt-5 space-y-4">
            <div className="space-y-3 rounded-xl border border-white/15 p-4">
              <p className="font-medium">Copy the {levelName(level).toLowerCase()} upwards</p>
              <p className="text-sm text-white/80">Copies its rooms, furniture, stairs and balconies. Higher floors move up.</p>
              <div className="flex gap-3">
                <input type="number" aria-label="Number of copies" min={1} max={room} value={copies} onChange={e => setCopies(Math.max(1, Math.min(room, Math.floor(Number(e.target.value)) || 1)))} className="h-11 w-20 rounded-lg border border-white/20 bg-black/20 px-3 text-white" />
                <Button type="button" size="lg" className="h-11 flex-1" disabled={room < 1} onClick={() => run(() => addFloor(copies))}><Copy aria-hidden /> {copies === 1 ? "Add 1 copy" : `Add ${copies} copies`}</Button>
              </div>
            </div>
            <Button type="button" variant="outline" size="lg" className="w-full" disabled={room < 1} onClick={() => run(() => addFloor("empty"))}><Plus aria-hidden /> Add an empty floor on top</Button>
            {count > 1 && !roomsOn(currentDesign.rooms, level).some(({ id }) => isCustomersRoom(currentDesign, id)) && <Button type="button" variant="destructive" size="lg" className="w-full" onClick={() => run(deleteFloor)}><Trash2 aria-hidden /> Delete the {levelName(level).toLowerCase()} and everything on it</Button>}
          </div>
        </Modal>
      )}
    </div>
  );
}

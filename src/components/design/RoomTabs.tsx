"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { FileUp, Plus, Trash2, Trees } from "lucide-react";
import { useDesign } from "@/lib/design-context";
import { roomsOn } from "@/lib/levels";
import { isCustomersRoom } from "@/lib/requests";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

const ImportPlan = dynamic(() => import("./plan-import/ImportPlan").then(module => module.ImportPlan), { ssr: false });

/** Switches between, adds and deletes rooms. `withOutside` adds the stairs, balconies and garden, `withImport` importing a plan. */
export function RoomTabs({ withOutside = false, withImport = withOutside }: { withOutside?: boolean; withImport?: boolean }) {
  const { currentDesign, currentRoom, setActiveRoomId, level, outside, setOutside, addRoom, deleteRoom } = useDesign();
  const [dialog, setDialog] = useState<"add" | "delete" | "import" | null>(null);
  const [name, setName] = useState("");
  if (!currentDesign || !currentRoom) return null;

  const rooms = roomsOn(currentDesign.rooms, level);

  const add = () => {
    if (!name.trim()) return;
    addRoom(name.trim());
    setDialog(null);
  };

  return (
    <div data-tour="rooms" className={`flex min-w-0 max-w-full items-center gap-1 ${withOutside ? "max-sm:order-last max-sm:w-full sm:flex-1" : ""}`}>
      <div role="group" aria-label="Rooms" className={`flex min-w-0 gap-1 overflow-x-auto ${withOutside ? "max-sm:flex-1" : ""}`}>
        {rooms.map(room => (
          <button
            key={room.id}
            type="button"
            aria-pressed={!outside && room.id === currentRoom.id}
            onClick={() => setActiveRoomId(room.id)}
            className={`min-h-11 shrink-0 rounded-lg px-4 text-sm transition-colors ${!outside && room.id === currentRoom.id ? "bg-white/15 font-medium text-white" : "text-white/80 hover:bg-white/10"}`}
          >
            {room.name}
          </button>
        ))}
        {withOutside && (
          <button
            type="button"
            aria-pressed={outside}
            onClick={() => setOutside(true)}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 text-sm transition-colors ${outside ? "bg-white/15 font-medium text-white" : "text-white/80 hover:bg-white/10"}`}
          >
            <Trees className="size-4" aria-hidden /> Structure and garden
          </button>
        )}
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label="Add a room" title="Add a room" onClick={() => { setName(""); setDialog("add"); }} className="size-11"><Plus /></Button>
      {withImport && <Button type="button" variant="ghost" size="icon" aria-label="Import a home plan" title="Import a home plan" onClick={() => setDialog("import")} className="size-11 xl:w-auto xl:px-4"><FileUp /><span className="hidden xl:inline">Import plan</span></Button>}
      {rooms.length > 1 && !outside && !isCustomersRoom(currentDesign, currentRoom.id) && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${currentRoom.name}`} title="Delete this room" onClick={() => setDialog("delete")} className="size-11 text-red-300 hover:bg-red-500/10 hover:text-red-200"><Trash2 /></Button>
      )}

      {dialog === "import" && <ImportPlan onClose={() => setDialog(null)} />}
      {dialog === "add" && (
        <Modal title="Add a room" onClose={() => setDialog(null)}>
          <div className="mt-5 space-y-5">
            <Field label="Room name">
              <input
                autoFocus maxLength={40} value={name} placeholder="Kitchen" className={fieldClass}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
              />
            </Field>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" size="lg" onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="button" size="lg" onClick={add} disabled={!name.trim()}>Add room</Button>
            </div>
          </div>
        </Modal>
      )}
      {dialog === "delete" && (
        <Modal title={`Delete ${currentRoom.name}?`} description="The room and its furniture will be removed from this design." onClose={() => setDialog(null)}>
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="ghost" size="lg" onClick={() => setDialog(null)}>Cancel</Button>
            <Button type="button" variant="destructive" size="lg" onClick={() => { deleteRoom(currentRoom.id); setDialog(null); }}>Delete room</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

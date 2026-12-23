"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FileUp, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { loadStarters, starterImage, type Starter } from "@/lib/room-sets";
import { useMeasures } from "@/lib/units";

const tile = "flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/20 text-left transition-colors hover:border-peach hover:bg-white/10";
const plain = "grid aspect-[4/3] w-full place-items-center bg-black/20 text-peach";

/** The first question of a new design. Closing it leaves the empty room. */
export function StarterPicker({ onPick, onImport, onClose }: { onPick: (starter: Starter) => void; onImport: () => void; onClose: () => void }) {
  const { size } = useMeasures();
  const [starters, setStarters] = useState<Starter[]>([]);
  useEffect(() => {
    let active = true;
    loadStarters().then(found => { if (active) setStarters(found); }).catch(error => console.warn("Could not load the furnished rooms:", error));
    return () => { active = false; };
  }, []);

  return (
    <Modal title="Which room is it?" description="Start with a furnished room and change anything you like, or with an empty one. You can add more rooms later." onClose={onClose} className="max-w-4xl">
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <li><button type="button" autoFocus onClick={onClose} className={tile}><span className={plain}><Square className="size-10" strokeWidth={1.25} aria-hidden /></span><span className="p-3">Empty room</span></button></li>
        <li><button type="button" onClick={onImport} className={tile}><span className={plain}><FileUp className="size-10" strokeWidth={1.25} aria-hidden /></span><span className="p-3">My home plan<span className="block text-sm text-white/75">From a picture, PDF or CAD file</span></span></button></li>
        {starters.map(starter => (
          <li key={starter.id}>
            <button type="button" onClick={() => onPick(starter)} className={tile}>
              <span className="relative aspect-[4/3] w-full bg-black/20"><Image src={starterImage(starter.id)} alt="" fill sizes="(max-width: 640px) 50vw, 12rem" className="object-cover" /></span>
              <span className="p-3">{starter.name}<span className="block text-sm text-white/75">{size(starter.room.width, starter.room.length)}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-end"><Button type="button" variant="ghost" size="lg" onClick={onClose}>Start empty</Button></div>
    </Modal>
  );
}

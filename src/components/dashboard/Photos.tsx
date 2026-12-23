"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { isTrustedImageUrl } from "@/lib/showcase-data";
import { cn } from "@/components/ui/utils";

/** A photo that is stored already, or one that still has to be sent */
export type Photo = string | File;

function Preview({ photo }: { photo: Photo }) {
  const [address, setAddress] = useState<string | null>(null);
  useEffect(() => {
    if (typeof photo === "string") return;
    const url = URL.createObjectURL(photo);
    // The address only exists in this browser, so it can't be made while drawing the page
    const timer = setTimeout(() => setAddress(url));
    return () => { clearTimeout(timer); URL.revokeObjectURL(url); };
  }, [photo]);
  const source = typeof photo === "string" ? photo : address;
  if (!source) return null;
  // eslint-disable-next-line @next/next/no-img-element -- may be a file that only exists in this browser
  return <img src={source} alt="" className="size-full object-cover" />;
}

/** Chooses photos and shows them. They are sent together with the form. */
export function PhotoPicker({ photos, onChange, max, label = "Add photos", compact = false }: { photos: Photo[]; onChange: (photos: Photo[]) => void; max: number; label?: string; /** A button of ordinary height */ compact?: boolean }) {
  const add = (files: FileList | null) => {
    const pictures = [...(files ?? [])].filter(file => file.type.startsWith("image/") && file.size > 0);
    if (files?.length && pictures.length < files.length) toast.error("Only pictures can be added.");
    if (photos.length + pictures.length > max) toast.error(max === 1 ? "You can add one photo." : `You can add up to ${max} photos.`);
    onChange([...photos, ...pictures].slice(0, max));
  };
  return (
    <ul className="flex flex-wrap gap-3">
      {photos.map((photo, i) => (
        <li key={typeof photo === "string" ? photo : `${photo.name}-${photo.lastModified}-${i}`} className="relative size-24 overflow-hidden rounded-xl bg-black/30">
          <Preview photo={photo} />
          <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(photos.filter((_, other) => other !== i))} className="absolute right-0 top-0 grid size-11 place-items-center">
            <span className="grid size-7 place-items-center rounded-full bg-forest"><X className="size-4" aria-hidden /></span>
          </button>
        </li>
      ))}
      {photos.length < max && (
        <li>
          <label className={cn("flex cursor-pointer items-center justify-center rounded-xl text-center text-sm hover:bg-white/10 focus-within:ring-2 focus-within:ring-peach", compact ? "h-11 gap-2 px-3" : "h-24 min-w-24 flex-col gap-1 border border-dashed border-white/40 px-3")}>
            <ImagePlus className="size-5" aria-hidden /> {label}
            <input type="file" accept="image/*" multiple={max > 1} className="sr-only" onChange={e => { add(e.target.files); e.target.value = ""; }} />
          </label>
        </li>
      )}
    </ul>
  );
}

/** Photos that were sent. Each opens in full in a new tab. */
export function PhotoList({ photos, className }: { photos: string[] | undefined; className?: string }) {
  const shown = (photos ?? []).filter(isTrustedImageUrl);
  if (!shown.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-3", className)}>
      {shown.map((photo, i) => (
        <li key={photo}>
          <a href={photo} target="_blank" rel="noopener noreferrer" className="relative block size-28 overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach">
            <Image src={photo} alt={`Photo ${i + 1}, open in full`} fill sizes="7rem" className="object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}

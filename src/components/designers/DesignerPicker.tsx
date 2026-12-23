"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DesignPicture } from "@/components/design/DesignPicture";
import { Spinner } from "@/components/ui/notice";
import { matchDesigners, type DesignerProfile } from "@/lib/designers";
import { fetchShowcase } from "@/lib/showcase";
import type { ShowcaseEntry } from "@/lib/showcase-data";
import { Avatar } from "./Avatar";

/** Designers side by side, with an introduction and their latest work. */
export function DesignerPicker({ designers, wish = "", value, onChange }: { /** The style the customer likes. Designers who work in it come first */ wish?: string; designers: DesignerProfile[] | null; value: string; onChange: (id: string) => void }) {
  const [work, setWork] = useState<ShowcaseEntry[]>([]);
  useEffect(() => {
    let active = true;
    fetchShowcase().then(entries => { if (active) setWork(entries); }).catch(error => console.warn("Could not load the designers' work:", error));
    return () => { active = false; };
  }, []);
  const latest = useMemo(() => new Map(designers?.map(({ id }) => [id, work.filter(entry => entry.designerId === id).slice(0, 3)])), [designers, work]);

  if (!designers) return <Spinner label="Loading designers" />;
  if (!designers.length) return <p className="py-8 text-center text-lg">No designers are available right now. Please try again later.</p>;

  return (
    <fieldset>
      <legend className="mb-3 text-sm text-white/80">Choose your designer</legend>
      <ul className="grid gap-4 md:grid-cols-2">
        {matchDesigners(designers, wish).map(({ designer: { id, name, photoURL, intro, styles, available }, matches }) => (
          <li key={id} className={`relative flex flex-col gap-4 rounded-2xl border p-4 transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-peach ${value === id ? "border-peach bg-white/10" : "border-white/20"} ${available ? "hover:bg-white/10" : "opacity-70"}`}>
            {/* The whole card is the button of this choice */}
            <label className="flex cursor-pointer items-center gap-4 after:absolute after:inset-0">
              <Avatar name={name} photoURL={photoURL} />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-xl">{name}</span>
                {(styles.length > 0 || !available) && <span className="block text-sm text-white/80">{available ? styles.join(", ") : "Not taking new requests right now"}</span>}
              </span>
              <input type="radio" name="designer" required value={id} checked={value === id} disabled={!available} onChange={() => onChange(id)} className="size-5 shrink-0 accent-peach" />
            </label>
            {available && matches.length > 0 && <p className="-mt-1 w-fit rounded-full bg-sage px-3 py-1 text-sm font-medium text-night">Works in the style you like</p>}
            {intro && <p className="line-clamp-4 whitespace-pre-line break-words text-white/85">{intro}</p>}
            {!!latest.get(id)?.length && (
              <div className="mt-auto space-y-2">
                <div className="grid grid-cols-3 gap-2">{latest.get(id)!.map(entry => <DesignPicture key={entry.id} cover={entry.cover} rooms={entry.rooms} className="aspect-[4/3] w-full rounded-lg" />)}</div>
                <Link href={`/designers/${id}`} target="_blank" className="relative z-10 inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-peach">See {name.split(" ")[0]}&apos;s work<span className="sr-only"> in a new tab</span></Link>
              </div>
            )}
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

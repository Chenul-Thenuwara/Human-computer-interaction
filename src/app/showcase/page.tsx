"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { GalleryTitle } from "@/components/GalleryTabs";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { DesignPicture } from "@/components/design/DesignPicture";
import { Button } from "@/components/ui/button";
import { exampleImage, listExamples, type Example } from "@/lib/examples";
import { fetchShowcase } from "@/lib/showcase";
import type { ShowcaseEntry } from "@/lib/showcase-data";

const CARD = "block h-full rounded-2xl overflow-hidden border border-white/10 bg-moss hover:border-peach/50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach";

export default function ShowcasePage() {
  const [entries, setEntries] = useState<ShowcaseEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [examples, setExamples] = useState<Example[]>([]);

  useEffect(() => {
    let active = true;
    listExamples().then(found => { if (active) setExamples(found); }).catch(error => console.error("Error loading examples:", error));
    return () => { active = false; };
  }, []);

  const load = useCallback(() => {
    fetchShowcase()
      .then(setEntries)
      .catch(error => {
        console.error("Error loading the showcase:", error);
        setFailed(true);
      });
  }, []);

  useEffect(load, [load]);

  return (
    <div className="min-h-screen text-white">
      <SiteHeader />
      <main className="page py-10 md:py-14">
        <GalleryTitle current="/showcase" title="Room designs">Finished homes and rooms to look around. Open one to walk through it in 3D.</GalleryTitle>

        {examples.length > 0 && (
          <section aria-labelledby="homes" className="mb-14">
            <h2 id="homes" className="mb-6 text-2xl">Homes to explore</h2>
            <ul className="grid gap-5 md:grid-cols-2 md:gap-8">
              {examples.map(({ id, name, about }, index) => (
                <li key={id} className={index === 0 && examples.length % 2 ? "md:col-span-2" : undefined}>
                  <Link href={`/showcase/${id}`} className={`group ${CARD}`}>
                    <div className={`relative overflow-hidden ${index === 0 && examples.length % 2 ? "aspect-video md:aspect-[21/9]" : "aspect-video"}`}>
                      <Image src={exampleImage(id)} alt="" fill quality={85} sizes="(max-width: 768px) 100vw, 82rem" className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
                    </div>
                    <div className="p-6">
                      <h3 className="text-xl">{name}</h3>
                      <p className="mt-1 text-sm text-white/75">{about}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <h2 className="mb-6 text-2xl">Shared by our designers</h2>
        {failed ? (
          <div role="alert" className="py-20 text-center space-y-4">
            <p className="text-white/80">The room designs couldn&apos;t be loaded.</p>
            <Button variant="outline" className="rounded-full border-white/20" onClick={() => { setFailed(false); load(); }}>Try again</Button>
          </div>
        ) : !entries ? (
          <div role="status" aria-label="Loading room designs" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 pb-20">
            {[0, 1, 2].map(i => <div key={i} className="h-80 rounded-2xl bg-white/5 animate-pulse" />)}
          </div>
        ) : entries.length === 0 ? (
          <p className="pb-20 text-white/75">Nothing here yet. Designs shared from the dashboard will appear here.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 pb-20 md:gap-8">
            {entries.map(({ id, title, designerName, rooms, cover }) => {
              const items = rooms.reduce((total, room) => total + room.furniture.length, 0);
              return (
                <li key={id}>
                  <Link
                    href={`/showcase/${id}`}
                    className={CARD}
                  >
                    <DesignPicture cover={cover} rooms={rooms} className="h-56 w-full" />
                    <div className="p-6">
                      <h3 className="text-xl truncate">{title}</h3>
                      <p className="mt-1 text-sm text-white/70">By {designerName}</p>
                      <p className="mt-3 text-sm text-white/75">
                        {rooms.length} {rooms.length === 1 ? "room" : "rooms"} · {items} {items === 1 ? "item" : "items"}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

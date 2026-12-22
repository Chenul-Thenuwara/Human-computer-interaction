"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { GalleryTabs } from "@/components/GalleryTabs";
import { SiteHeader } from "@/components/SiteHeader";
import { RoomPlanPreview } from "@/components/design/RoomPlanPreview";
import { Button } from "@/components/ui/button";
import { fetchShowcase } from "@/lib/showcase";
import type { ShowcaseEntry } from "@/lib/showcase-data";

export default function ShowcasePage() {
  const [entries, setEntries] = useState<ShowcaseEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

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
      <SiteHeader className="backdrop-blur-sm" />
      <main className="max-w-[1400px] mx-auto px-6 md:px-12 py-12">
        <div className="text-center mb-12 space-y-6">
          <h1 className="text-5xl md:text-7xl font-medium tracking-tight" style={{ fontFamily: "var(--font-italiana)" }}>Room Designs</h1>
          <p className="text-lg text-white/70 max-w-2xl mx-auto font-light">Real layouts shared by our designers. Open one to walk around it in 3D.</p>
          <GalleryTabs current="/showcase" />
        </div>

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
          <div className="py-20 text-center space-y-4">
            <LayoutGrid className="w-10 h-10 mx-auto text-white/40" aria-hidden="true" />
            <h2 className="text-2xl" style={{ fontFamily: "var(--font-italiana)" }}>No room designs yet</h2>
            <p className="text-white/70">Designs shared from the dashboard will appear here.</p>
          </div>
        ) : (
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 pb-20">
            {entries.map(({ id, title, designerName, rooms }) => {
              const items = rooms.reduce((total, room) => total + room.furniture.length, 0);
              return (
                <li key={id}>
                  <Link
                    href={`/showcase/${id}`}
                    className="group block h-full rounded-2xl overflow-hidden border border-white/10 bg-white/5 hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3b5a1]"
                  >
                    <RoomPlanPreview rooms={rooms} className="w-full h-56 p-6 bg-black/20" />
                    <div className="p-6">
                      <h2 className="text-xl truncate" style={{ fontFamily: "var(--font-italiana)" }}>{title}</h2>
                      <p className="mt-1 text-sm text-white/70">By {designerName}</p>
                      <p className="mt-3 text-sm text-white/60">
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
    </div>
  );
}

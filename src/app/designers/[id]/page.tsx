"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DesignPicture } from "@/components/design/DesignPicture";
import { Avatar } from "@/components/designers/Avatar";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { fetchDesignerProfile, type DesignerProfile } from "@/lib/designers";
import { fetchShowcaseOf } from "@/lib/showcase";
import type { ShowcaseEntry } from "@/lib/showcase-data";

/** A designer's public page: who they are and what they made. */
export default function DesignerPage() {
  const { id } = useParams<{ id: string }>();
  const [designer, setDesigner] = useState<DesignerProfile | "missing" | "failed" | null>(null);
  const [work, setWork] = useState<ShowcaseEntry[] | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchDesignerProfile(id).then(found => { if (active) setDesigner(found ?? "missing"); }).catch(error => {
      console.error("Error loading the designer:", error);
      if (active) setDesigner("failed");
    });
    fetchShowcaseOf(id).then(found => { if (active) setWork(found); }).catch(error => {
      console.error("Error loading the designer's work:", error);
      if (active) setWork([]);
    });
    return () => { active = false; };
  }, [id, attempt]);

  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main className="mx-auto max-w-[87.5rem] px-6 pb-24 sm:px-8">
        <Link href="/services" className="inline-flex min-h-11 items-center gap-2 text-white/85 hover:text-peach"><ArrowLeft className="size-4" aria-hidden /> Design service</Link>
        {designer === null && <Spinner label="Loading this designer" />}
        {(designer === "missing" || designer === "failed") && (
          <div role="alert" className="space-y-4 py-24 text-center text-lg">
            <p>{designer === "missing" ? "This designer doesn't have a page." : "This page couldn't be loaded."}</p>
            {designer === "failed" && <Button size="lg" onClick={() => { setDesigner(null); setAttempt(n => n + 1); }}>Try again</Button>}
          </div>
        )}
        {designer && typeof designer === "object" && (
          <>
            <section className="grid gap-8 py-10 md:grid-cols-[auto_1fr] md:gap-12 md:py-16">
              <Avatar name={designer.name} photoURL={designer.photoURL} className="size-32 text-5xl md:size-52 md:text-7xl" />
              <div className="max-w-2xl space-y-5 self-center">
                <div>
                  <h1 className="break-words text-5xl sm:text-6xl">{designer.name}</h1>
                  {designer.styles.length > 0 && <p className="mt-2 text-lg text-peach">{designer.styles.join(", ")}</p>}
                </div>
                {designer.intro && <p className="whitespace-pre-line break-words text-xl text-white/85">{designer.intro}</p>}
                {designer.available
                  ? <Link href={`/dashboard?request=1&designer=${encodeURIComponent(designer.id)}`} className="inline-flex min-h-12 items-center rounded-full bg-peach px-8 font-medium text-pine hover:bg-white">Ask {designer.name.split(" ")[0]} for a design</Link>
                  : <p className="text-lg">Not taking new requests right now.</p>}
              </div>
            </section>
            <section aria-labelledby="work">
              <h2 id="work" className="mb-6 text-3xl">Homes and rooms</h2>
              {!work ? <Spinner label="Loading their work" /> : work.length === 0 ? <p className="text-white/80">Nothing in the gallery yet.</p> : (
                <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                  {work.map(({ id: entry, title, cover, rooms }) => (
                    <li key={entry}>
                      <Link href={`/showcase/${entry}`} className="block h-full overflow-hidden rounded-2xl border border-white/10 bg-moss transition-colors hover:border-peach/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach">
                        <DesignPicture cover={cover} rooms={rooms} className="h-60 w-full" />
                        <h3 className="break-words p-5 text-xl">{title}</h3>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

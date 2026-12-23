"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Rotate3d } from "lucide-react";
import { FavouriteButton } from "@/components/FavouriteButton";
import { FurnitureCard } from "@/components/FurnitureCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { categoryLabel, findAlternatives } from "@/lib/catalog";
import type { FurnitureItem } from "@/lib/design-context";
import { estimatePiece, formatRange } from "@/lib/estimate";
import { findItem } from "@/lib/find-item";
import { loadLibrary, type BuiltInLibrary } from "@/lib/library";
import { useSiteContent } from "@/lib/site-content-context";
import { useMeasures } from "@/lib/units";
import { useMoney } from "@/lib/use-money";

const ItemView3D = dynamic(() => import("@/components/ItemView3D"), { ssr: false, loading: () => <Spinner label="Loading the 3D view" /> });

const HANGS: Partial<Record<NonNullable<FurnitureItem["mount"]>, string>> = { wall: "Hangs on a wall", ceiling: "Hangs from the ceiling", top: "Stands on other furniture" };

export default function PiecePage() {
  const { id } = useParams<{ id: string }>();
  const { content } = useSiteContent();
  const money = useMoney();
  const { length } = useMeasures();
  const [found, setFound] = useState<Awaited<ReturnType<typeof findItem>> | "missing" | "failed">(null);
  const [library, setLibrary] = useState<BuiltInLibrary | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    findItem(decodeURIComponent(id))
      .then(result => { if (active) setFound(result ?? "missing"); })
      .catch(error => { console.error("Error loading the piece:", error); if (active) setFound("failed"); });
    loadLibrary().then(loaded => { if (active) setLibrary(loaded); }).catch(() => { /* Only the similar pieces are left out */ });
    return () => { active = false; };
  }, [id, attempt]);

  const item = found && typeof found === "object" ? found.item : null;
  const categories = useMemo(() => [...content.categories, ...(library?.categories ?? [])], [content.categories, library]);
  const similar = useMemo(() => (item && library ? findAlternatives(item, library.items, 4) : []), [item, library]);

  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main className="page pb-20">
        <Link href="/gallery" className="mb-4 inline-flex min-h-11 items-center gap-2 text-white/85 hover:text-peach"><ArrowLeft className="size-4" aria-hidden /> All furniture</Link>
        {found === null && <Spinner label="Loading this piece" />}
        {(found === "missing" || found === "failed") && (
          <div role="alert" className="space-y-4 py-24 text-center">
            <p className="text-lg">{found === "missing" ? "This piece isn't in the collection any more." : "This piece couldn't be loaded."}</p>
            {found === "failed" && <Button size="lg" onClick={() => { setFound(null); setAttempt(n => n + 1); }}>Try again</Button>}
            {found === "missing" && <Button size="lg" asChild><Link href="/gallery">See all furniture</Link></Button>}
          </div>
        )}
        {item && (
          <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-14">
            <div className="relative aspect-square overflow-hidden rounded-3xl bg-lichen sm:aspect-[4/3]">
              <ItemView3D key={item.id} item={item} />
              <p className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-forest px-4 py-2 text-sm"><Rotate3d className="size-4" aria-hidden /> Drag to turn</p>
            </div>
            <div className="space-y-6 self-center">
              <div>
                <p className="text-sage">{categoryLabel(item.type, categories)}</p>
                <h1 className="mt-1 break-words text-4xl sm:text-5xl">{item.name}</h1>
              </div>
              {item.description && <p className="text-lg text-white/85">{item.description}</p>}
              <dl className="grid grid-cols-3 divide-x divide-white/15 border-y border-white/15 py-5 text-center">
                {([["Width", item.width], ["Depth", item.depth], ["Height", item.height]] as const).map(([label, size]) => (
                  <div key={label} className="flex flex-col-reverse"><dt className="text-sm text-white/75">{label}</dt><dd className="text-2xl tabular-nums">{length(size, { small: true })}</dd></div>
                ))}
              </dl>
              {item.mount && HANGS[item.mount] && <p className="text-white/80">{HANGS[item.mount]}</p>}
              {estimatePiece(item, money) > 0 && (
                <div>
                  <p className="text-white/80">Something like this costs about</p>
                  <p className="text-2xl text-peach">{formatRange(estimatePiece(item, money), money)}</p>
                  <p className="mt-1 text-sm text-white/75">A rough estimate from typical prices. Prism is for planning, so nothing is sold here.</p>
                </div>
              )}
              <div className="flex items-center gap-3">
                <Link href={`/design/new?item=${encodeURIComponent(decodeURIComponent(id))}`} className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-peach px-8 font-medium text-pine hover:bg-white">{found && typeof found === "object" && found.outside ? "Try it in a garden" : "Try it in a room"}</Link>
                <FavouriteButton item={item} className="size-12 border border-white/30" />
              </div>
            </div>
          </div>
        )}
        {similar.length > 0 && (
          <section aria-labelledby="similar" className="mt-20">
            <h2 id="similar" className="mb-6 text-3xl">Similar pieces</h2>
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{similar.map(other => <li key={other.id}><FurnitureCard item={other} categories={categories} /></li>)}</ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

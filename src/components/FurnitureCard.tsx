"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import type { FurnitureItem } from "@/lib/design-context";
import { categoryLabel } from "@/lib/catalog";
import { pieceAddress } from "@/lib/find-item";
import type { Category } from "@/lib/site-content";
import { estimatePiece, formatEstimate } from "@/lib/estimate";
import { useMeasures } from "@/lib/units";
import { useMoney } from "@/lib/use-money";
import { FavouriteButton } from "./FavouriteButton";

/** Pictures of the built-in models have no background. */
const CUT_OUTS = "/library/thumbs/";
const SIZES = "(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw";

/** Fills the frame with the photo. Tall photos are shown whole over a blurred copy, so nothing is cut off. */
function Photo({ src, name }: { src: string; name: string }) {
  const [tall, setTall] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-white"><ImageOff aria-hidden className="size-6" /> No photo yet</div>;
  }
  return (
    <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
      {tall && <Image src={src} alt="" aria-hidden fill sizes={SIZES} className="scale-125 object-cover blur-2xl" />}
      <Image
        src={src} alt={name} fill sizes={SIZES}
        onLoad={e => setTall(e.currentTarget.naturalWidth < e.currentTarget.naturalHeight * 0.95)}
        onError={() => setFailed(true)}
        className={tall ? "object-contain" : "object-cover"}
      />
    </div>
  );
}

/** One product, or one of the built-in models, in the public collection. */
export function FurnitureCard({ item, categories }: { item: FurnitureItem; categories: Category[] }) {
  const money = useMoney();
  const { size } = useMeasures();
  const price = formatEstimate(estimatePiece(item, money), money);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-moss transition-colors duration-300 hover:border-peach/50 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-peach">
      {/* A middle tone, so both white and dark items stand out */}
      <div className="relative aspect-[4/3] overflow-hidden bg-lichen">
        {item.imageUrl?.startsWith(CUT_OUTS)
          ? <Image src={item.imageUrl} alt={item.name} fill unoptimized className="object-contain p-2 sm:p-4 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
          : <Photo key={item.imageUrl} src={item.imageUrl ?? ""} name={item.name} />}
        <FavouriteButton item={item} className="absolute right-2 top-2 z-10 sm:right-3 sm:top-3 bg-forest/90 hover:bg-forest" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:gap-2 sm:p-5">
        <p className="text-sm text-sage">{categoryLabel(item.type, categories)}</p>
        <h3 className="line-clamp-3 break-words text-lg leading-snug sm:text-xl text-white" title={item.name}><Link href={pieceAddress(item)} className="outline-none after:absolute after:inset-0">{item.name}</Link></h3>
        {item.description && <p className="line-clamp-2 text-sm leading-relaxed text-white/75 max-sm:hidden">{item.description}</p>}
        <p className="mt-auto border-t border-white/10 pt-3 text-sm text-white/75"><span className="sr-only">Width, depth and height: </span>{size(item.width, item.depth, item.height)}</p>
        {price && <p className="text-sm text-peach">{price}</p>}
      </div>
    </article>
  );
}

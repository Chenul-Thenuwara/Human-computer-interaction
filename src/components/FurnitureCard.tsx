"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import type { FurnitureItem } from "@/lib/design-context";
import { isBuiltIn } from "@/lib/library";
import { categoryLabel, findAlternatives, isInStock } from "@/lib/catalog";
import { formatPrice } from "@/lib/site-content";
import type { Category } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";

const round = (metres: number) => Math.round(metres * 100) / 100;
const SIZES = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw";

/** Fills the frame with the photo. Tall photos are shown whole over a blurred copy, so nothing is cut off. */
function Photo({ src, name }: { src: string; name: string }) {
  const [tall, setTall] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-[#3f4f46]"><ImageOff aria-hidden className="size-6" /> No photo yet</div>;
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
export function FurnitureCard({ item, catalog, categories }: { item: FurnitureItem; catalog: FurnitureItem[]; categories: Category[] }) {
  const builtIn = isBuiltIn(item);
  const { content } = useSiteContent();
  const inStock = isInStock(item);
  const alternatives = inStock ? [] : findAlternatives(item, catalog, 2);
  const price = formatPrice(item.price, content.currency);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1b2a24] transition-colors duration-300 hover:border-[#f3b5a1]/50">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#efece5]">
        {builtIn && item.imageUrl
          ? <Image src={item.imageUrl} alt={item.name} fill unoptimized className="object-contain p-4 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
          : <Photo key={item.imageUrl} src={item.imageUrl ?? ""} name={item.name} />}
        {!inStock && <span className="absolute right-3 top-3 rounded-full bg-amber-300 px-3 py-1 text-xs font-semibold text-[#233529]">Out of stock</span>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-sm text-[#9fbda9]">{categoryLabel(item.type, categories)}</p>
        <h3 className="line-clamp-3 text-xl leading-snug text-white" title={item.name}>{item.name}</h3>
        {item.description && <p className="line-clamp-2 text-sm leading-relaxed text-white/75">{item.description}</p>}
        {alternatives.length > 0 && <p className="line-clamp-2 text-sm text-white/75">In stock instead: {alternatives.map(other => other.name).join(", ")}</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-t border-white/10 pt-3">
          <p className="text-sm text-white/75"><span className="sr-only">Width, depth and height: </span>{round(item.width)} × {round(item.depth)} × {round(item.height)} m</p>
          {price ? <p className="text-lg font-semibold text-[#f3b5a1]">{price}</p> : builtIn && <p className="text-sm text-[#9fbda9]">Free to place in 3D</p>}
        </div>
      </div>
    </article>
  );
}

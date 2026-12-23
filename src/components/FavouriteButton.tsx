"use client";

import { Heart } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { FurnitureItem } from "@/lib/design-context";
import { useUserSettings } from "@/lib/user-settings";

export const favouriteId = (item: Pick<FurnitureItem, "id" | "catalogId">) => item.catalogId ?? item.id;

/** Keeps a piece with the person's favourites, to find it again in the editor. */
export function FavouriteButton({ item, className }: { item: Pick<FurnitureItem, "id" | "catalogId" | "name">; className?: string }) {
  const { settings: { favourites }, update } = useUserSettings();
  const id = favouriteId(item);
  const liked = favourites.includes(id);
  return (
    <button
      type="button" aria-pressed={liked} aria-label={`${item.name}, favourite`} title={liked ? "Remove from favourites" : "Add to favourites"}
      onClick={() => update({ favourites: liked ? favourites.filter(other => other !== id) : [id, ...favourites].slice(0, 500) })}
      className={cn("grid size-11 shrink-0 place-items-center rounded-full transition-colors", liked ? "text-peach" : "text-white/80 hover:text-peach", className)}
    >
      <Heart className={cn("size-5", liked && "fill-current")} aria-hidden />
    </button>
  );
}

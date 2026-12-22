"use client";

import { useState } from "react";
import Image from "next/image";
import type { ImageSlot } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";

/** Pictures made in Prism itself, used until an admin chooses others or when a chosen one no longer loads. */
const OWN: Record<ImageSlot, string> = {
  homeLeft: "/home/room-bedroom.webp",
  homeCentre: "/home/house-night.webp",
  homeRight: "/home/room-bathroom.webp",
  aboutHero: "/home/walk-living-room.webp",
  aboutMission: "/home/walk-kitchen.webp",
  aboutClosing: "/home/garden-evening.webp",
  contact: "/home/room-office.webp",
  signIn: "/home/house-night-pool.webp",
};

/** One of the site's photos, filling the box around it. */
export function SitePhoto({ slot, sizes, priority, className = "" }: { slot: ImageSlot; sizes: string; priority?: boolean; className?: string }) {
  const { content, status } = useSiteContent();
  const [broken, setBroken] = useState("");
  const chosen = content.images[slot];
  // Waiting for the admin's choice avoids showing one picture and then swapping it
  if (status === "loading") return null;
  const src = chosen && chosen !== broken ? chosen : OWN[slot];
  return <Image key={src} src={src} alt="" fill quality={85} sizes={sizes} priority={priority} onError={() => setBroken(src)} className={`object-cover ${className}`} />;
}

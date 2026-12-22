"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import { SiteHeader } from "@/components/SiteHeader";
import type { ImageSlot } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";

const rise: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
};

function Arch({ slot, className }: { slot: ImageSlot; className: string }) {
  const { content } = useSiteContent();
  const src = content.images[slot];
  if (!src) return null;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }} className={`absolute overflow-hidden rounded-t-full shadow-2xl ${className}`}>
      <Image src={src} alt="" fill className="object-cover" sizes="(max-width: 768px) 45vw, 26rem" />
    </motion.div>
  );
}

export default function HomePage() {
  const { content } = useSiteContent();
  const { first, accent, last } = content.headline;
  const lines = first || accent || last ? { first, accent, last } : { first: "Discover", accent: "The best", last: "Furniture" };
  const heading = "block text-[clamp(3.5rem,13vw,10rem)] leading-[0.9] drop-shadow-lg";

  return (
    <div className="flex min-h-dvh flex-col overflow-hidden">
      <SiteHeader />
      <main className="relative flex flex-1 items-center justify-center py-16">
        <div className="absolute left-1/2 top-1/2 h-[24rem] w-[18rem] -translate-x-1/2 -translate-y-1/2 rounded-t-full border border-[#f3b5a1]/40 md:h-[36rem] md:w-[24rem]" aria-hidden />
        <Arch slot="homeLeft" className="left-[3%] top-[8%] h-[11rem] w-[8rem] md:left-[6%] md:top-[20%] md:h-[22rem] md:w-[14rem] lg:h-[26rem] lg:w-[17rem]" />
        <Arch slot="homeCentre" className="bottom-[4%] left-1/2 h-[13rem] w-[11rem] -translate-x-1/2 md:h-[24rem] md:w-[20rem]" />
        <Arch slot="homeRight" className="right-[3%] top-[14%] h-[11rem] w-[8rem] md:right-[6%] md:top-[26%] md:h-[22rem] md:w-[14rem] lg:h-[26rem] lg:w-[17rem]" />
        <motion.div variants={{ visible: { transition: { staggerChildren: 0.12 } } }} initial="hidden" animate="visible" className="relative z-10 px-4 text-center">
          <h1>
            {lines.first && <motion.span variants={rise} className={heading}>{lines.first}</motion.span>}
            {lines.accent && <motion.span variants={rise} className="block -rotate-2 text-[clamp(2.75rem,11vw,8rem)] leading-[0.8] text-[#f3b5a1] drop-shadow-lg" style={{ fontFamily: "var(--font-italianno)" }}>{lines.accent}</motion.span>}
            {lines.last && <motion.span variants={rise} className={heading}>{lines.last}</motion.span>}
          </h1>
          <motion.div variants={rise} className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/gallery" className="flex min-h-12 items-center rounded-full bg-[#f3b5a1] px-8 font-medium text-[#233529] shadow-lg hover:bg-white">See the furniture</Link>
            <Link href="/design/new" className="flex min-h-12 items-center rounded-full border border-white/50 bg-[#10251f] px-8 shadow-lg hover:bg-white hover:text-[#233529]">Design a room</Link>
          </motion.div>
        </motion.div>
      </main>
    </div>
  );
}

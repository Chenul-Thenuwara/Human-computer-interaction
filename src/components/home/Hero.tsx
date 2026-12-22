"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, type MotionValue, type Variants } from "framer-motion";
import { SitePhoto } from "@/components/SitePhoto";
import type { ImageSlot } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";
import { croppedPhoto } from "@/lib/photo-sizes";
import { useCalm } from "@/lib/use-calm";

const EASE = [0.22, 1, 0.36, 1] as const;
const rise: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};

/** A photo in an arch that opens from the ground up, then drifts at its own pace while scrolling. */
function Arch({ slot, className, delay, scroll, drift }: { slot: ImageSlot; className: string; delay: number; scroll: MotionValue<number>; drift: number }) {
  const calm = useCalm();
  const y = useTransform(scroll, [0, 1], [0, calm ? 0 : drift]);
  return (
    <motion.div style={{ y }} className={`absolute ${className}`}>
      <motion.div initial={{ clipPath: "inset(100% 0% 0% 0%)" }} animate={{ clipPath: "inset(0% 0% 0% 0%)" }} transition={{ duration: calm ? 0 : 1.3, delay: calm ? 0 : delay, ease: EASE }} className="absolute inset-0">
        <div className="absolute inset-0 overflow-hidden rounded-t-full bg-[#1b2a24] shadow-2xl">
          <motion.div initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={{ duration: 1.8, delay, ease: EASE }} className="absolute inset-0">
            <SitePhoto slot={slot} sizes={`(max-width: 768px) ${croppedPhoto("11rem", "13rem")}, ${croppedPhoto("20rem", "26rem")}`} priority />
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function Hero() {
  const { content } = useSiteContent();
  const { first, accent, last } = content.headline;
  const lines = first || accent || last ? { first, accent, last } : { first: "Discover", accent: "The best", last: "Furniture" };
  const heading = "block text-[clamp(3.5rem,13vw,10rem)] leading-[0.9] drop-shadow-lg";
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });

  return (
    <section ref={section} className="relative flex min-h-[calc(100dvh-6rem)] items-center justify-center overflow-hidden py-16">
      <svg viewBox="0 0 384 576" fill="none" preserveAspectRatio="none" className="absolute left-1/2 top-1/2 h-[24rem] w-[18rem] -translate-x-1/2 -translate-y-1/2 text-[#f3b5a1]/40 md:h-[36rem] md:w-[24rem]" aria-hidden>
        <motion.path d="M.5 575.5V192a191.5 191.5 0 0 1 383 0v383.5Z" stroke="currentColor" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease: "easeInOut" }} />
      </svg>
      <Arch slot="homeLeft" delay={0.15} scroll={scrollYProgress} drift={-120} className="left-[3%] top-[8%] h-[11rem] w-[8rem] md:left-[6%] md:top-[20%] md:h-[22rem] md:w-[14rem] lg:h-[26rem] lg:w-[17rem]" />
      <Arch slot="homeCentre" delay={0.3} scroll={scrollYProgress} drift={60} className="bottom-[4%] left-1/2 h-[13rem] w-[11rem] -translate-x-1/2 md:h-[24rem] md:w-[20rem]" />
      <Arch slot="homeRight" delay={0.45} scroll={scrollYProgress} drift={-220} className="right-[3%] top-[14%] h-[11rem] w-[8rem] md:right-[6%] md:top-[26%] md:h-[22rem] md:w-[14rem] lg:h-[26rem] lg:w-[17rem]" />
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
    </section>
  );
}

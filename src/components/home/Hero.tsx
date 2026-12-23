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
        <div className="absolute inset-0 overflow-hidden rounded-t-full bg-moss shadow-2xl">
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
  const lines = first || accent || last ? { first, accent, last } : { first: "Design", accent: "and walk through", last: "Your home" };
  const heading = "block text-[clamp(3.5rem,min(13vw,17dvh),10rem)] leading-[0.9] drop-shadow-lg";
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });

  // The photos stand beside or above the words, as white letters on a bright photo are hard to read
  return (
    <section ref={section} className="relative flex min-h-[calc(100dvh-6rem)] items-center justify-center overflow-hidden py-16">
      <svg viewBox="0 0 384 576" fill="none" preserveAspectRatio="none" className="absolute left-1/2 top-1/2 h-[24rem] w-[18rem] -translate-x-1/2 -translate-y-1/2 text-peach/40 md:h-[36rem] md:w-[24rem]" aria-hidden>
        <motion.path d="M.5 575.5V192a191.5 191.5 0 0 1 383 0v383.5Z" stroke="currentColor" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease: "easeInOut" }} />
      </svg>
      <Arch slot="homeLeft" delay={0.15} scroll={scrollYProgress} drift={-120} className="left-[4%] top-[3%] h-[min(11rem,24dvh)] w-[8rem] md:left-[5%] md:top-[4%] md:h-[15rem] md:w-[11rem] lg:left-[3%] lg:top-[20%] lg:aspect-[17/26] lg:h-auto lg:w-[min(17rem,18vw)] min-[90rem]:left-[6%]" />
      <Arch slot="homeCentre" delay={0.3} scroll={scrollYProgress} drift={60} className="bottom-[3%] left-1/2 h-[11rem] w-[11rem] -translate-x-1/2 md:aspect-[5/6] md:h-[min(24rem,40dvh)] md:w-auto" />
      <Arch slot="homeRight" delay={0.45} scroll={scrollYProgress} drift={-220} className="right-[4%] top-[5%] h-[min(11rem,24dvh)] w-[8rem] md:right-[5%] md:top-[6%] md:h-[15rem] md:w-[11rem] lg:right-[3%] lg:top-[26%] lg:aspect-[17/26] lg:h-auto lg:w-[min(17rem,18vw)] min-[90rem]:right-[6%]" />
      <motion.div variants={{ visible: { transition: { staggerChildren: 0.12 } } }} initial="hidden" animate="visible" className="relative z-10 px-4 text-center">
        <h1>
          {lines.first && <motion.span variants={rise} className={heading}>{lines.first}</motion.span>}
          {lines.accent && <motion.span variants={rise} className="block -rotate-2 text-[clamp(2.75rem,min(11vw,14dvh),8rem)] leading-[0.8] text-peach drop-shadow-lg" style={{ fontFamily: "var(--font-italianno)" }}>{lines.accent}</motion.span>}
          {lines.last && <motion.span variants={rise} className={heading}>{lines.last}</motion.span>}
        </h1>
        <motion.div variants={rise} className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/design/new" className="flex min-h-12 items-center rounded-full bg-peach px-8 font-medium text-pine shadow-lg hover:bg-white">Design a room</Link>
          <Link href="/showcase" className="flex min-h-12 items-center rounded-full border border-white/50 bg-forest px-8 shadow-lg hover:bg-white hover:text-pine">Look inside a home</Link>
        </motion.div>
      </motion.div>
    </section>
  );
}

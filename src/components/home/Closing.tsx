"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { FULL_SCREEN } from "@/lib/photo-sizes";
import { useCalm } from "@/lib/use-calm";
import { Rise } from "./Rise";

/** The front door: an arch that opens to fill the screen. */
export function Closing() {
  const calm = useCalm();
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start 0.9", "start start"] });
  const clipPath = useTransform(scrollYProgress, [0, 1], calm ? ["inset(0% 0% 0% 0% round 0px 0px 0px 0px)", "inset(0% 0% 0% 0% round 0px 0px 0px 0px)"] : ["inset(20% 36% 0% 36% round 500px 500px 0px 0px)", "inset(0% 0% 0% 0% round 0px 0px 0px 0px)"]);
  const scale = useTransform(scrollYProgress, [0, 1], [calm ? 1 : 1.25, 1]);
  return (
    <section ref={section} className="relative flex min-h-svh items-center justify-center overflow-hidden px-6 py-24 text-center">
      <motion.div style={{ clipPath }} className="absolute inset-0">
        <motion.div style={{ scale }} className="absolute inset-0"><Image src="/home/house-night-pool.webp" alt="" fill quality={85} sizes={FULL_SCREEN} className="object-cover" /></motion.div>
        <div className="absolute inset-0 bg-[#0e1713]/60" />
      </motion.div>
      <div className="relative">
        <Rise text="Your home is next" className="!text-[clamp(3.25rem,11vw,10rem)] !leading-[0.95]" />
        <p className="mx-auto mt-6 max-w-md text-xl text-white">Design it yourself, or ask one of our designers to do it for you.</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/design/new" className="flex min-h-12 items-center rounded-full bg-[#f3b5a1] px-8 font-medium text-[#233529] shadow-lg hover:bg-white">Design a room</Link>
          <Link href="/contact" className="flex min-h-12 items-center rounded-full border border-white/60 bg-[#10251f] px-8 shadow-lg hover:bg-white hover:text-[#233529]">Talk to us</Link>
        </div>
      </div>
    </section>
  );
}

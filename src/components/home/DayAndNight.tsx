"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { clockTime } from "@/lib/daylight";
import { FULL_SCREEN } from "@/lib/photo-sizes";
import { useCalm } from "@/lib/use-calm";
import { DaySlider, TIMES } from "./DaySlider";
import { Rise } from "./Rise";

/** The picture has opened fully by here, and the day begins. */
const OPEN = 0.22;
const DUSK = 0.94;
const at = (index: number) => OPEN + ((DUSK - OPEN) * index) / (TIMES.length - 1);

function Moment({ index, scroll }: { index: number; scroll: MotionValue<number> }) {
  const opacity = useTransform(scroll, [at(index - 1), at(index)], [0, 1]);
  return (
    <motion.div style={{ opacity: index ? opacity : 1 }} className="absolute inset-0">
      <Image src={`/home/${TIMES[index].file}.webp`} alt="" fill quality={85} sizes={FULL_SCREEN} className="object-cover" />
    </motion.div>
  );
}

const Heading = () => (
  <div className="mx-auto max-w-6xl px-6 text-center">
    <Rise id="light" text="One house, morning to night" />
    <p className="mx-auto mt-4 max-w-md text-lg text-white/80">The sun crosses the sky and the lamps come on, just as they would at home.</p>
  </div>
);

function Pinned() {
  const section = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const clipPath = useTransform(scrollYProgress, [0, OPEN * 0.8], ["inset(12% 30% 0% 30% round 600px 600px 0px 0px)", "inset(0% 0% 0% 0% round 0px 0px 0px 0px)"]);
  const zoom = useTransform(scrollYProgress, [0, OPEN], [1.2, 1]);
  const controls = useTransform(scrollYProgress, [OPEN * 0.6, OPEN], [0, 1]);
  const hour = useTransform(scrollYProgress, TIMES.map((_, i) => at(i)), TIMES.map(time => time.hour));
  const clock = useTransform(hour, value => clockTime(Math.round(value * 4) / 4));
  // The sun climbs and sets along the arc above the clock, then the moon takes its place
  const angle = useTransform(hour, [7, 22], [Math.PI, 0]);
  const sunX = useTransform(angle, value => 100 + Math.cos(value) * 90);
  const sunY = useTransform(angle, value => 100 - Math.sin(value) * 90);
  const glow = useTransform(hour, [16, 19], ["#ffd27a", "#dfe8ff"]);
  useMotionValueEvent(scrollYProgress, "change", value => {
    const next = Math.min(Math.max(Math.round(((value - OPEN) / (DUSK - OPEN)) * (TIMES.length - 1)), 0), TIMES.length - 1);
    if (next !== now) setNow(next);
  });
  const goTo = (index: number) => {
    const box = section.current?.getBoundingClientRect();
    if (box) window.scrollTo({ top: window.scrollY + box.top + at(index) * (box.height - window.innerHeight), behavior: "smooth" });
  };

  return (
    <div ref={section} className="relative h-[420vh]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div role="img" aria-label={`A house designed in Prism, ${TIMES[now].label.toLowerCase()}`} style={{ clipPath }} className="absolute inset-0">
          <motion.div style={{ scale: zoom }} className="absolute inset-0">{TIMES.map((time, i) => <Moment key={time.file} index={i} scroll={scrollYProgress} />)}</motion.div>
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent" />
        </motion.div>
        <motion.div style={{ opacity: controls }} className="absolute inset-x-0 bottom-0 px-5 pb-6 md:px-12 md:pb-10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div className="flex items-end gap-5">
              <svg viewBox="0 0 200 108" className="h-14 overflow-visible md:h-20" aria-hidden>
                <path d="M10 100a90 90 0 0 1 180 0" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeDasharray="4 7" />
                <motion.circle cx={sunX} cy={sunY} r="9" style={{ fill: glow }} />
              </svg>
              <motion.p aria-hidden className="text-6xl tabular-nums leading-none md:text-8xl" style={{ fontFamily: "var(--font-italiana)" }}>{clock}</motion.p>
            </div>
            <div role="group" aria-label="Time of day" className="flex w-full gap-1 rounded-full border border-white/20 bg-[#10251f]/90 p-1 sm:w-auto">
              {TIMES.map(({ label }, i) => (
                <button key={label} type="button" aria-pressed={now === i} onClick={() => goTo(i)} className={`min-h-11 flex-1 rounded-full px-3 transition-colors sm:px-5 ${now === i ? "bg-[#f3b5a1] font-medium text-[#233529]" : "text-white hover:bg-white/15"}`}>{label}</button>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/** The same house from sunrise to night, driven by scrolling. */
export function DayAndNight() {
  const calm = useCalm();
  return (
    <section aria-labelledby="light" className="pt-10">
      <Heading />
      {calm ? <div className="mx-auto mt-10 max-w-6xl px-5"><DaySlider /></div> : <Pinned />}
      <p className="px-6 pt-8 text-center"><Link href="/showcase/modern-house" className="inline-flex min-h-11 items-center text-lg text-[#f3b5a1] underline-offset-8 hover:underline">Look around this house in 3D</Link></p>
    </section>
  );
}

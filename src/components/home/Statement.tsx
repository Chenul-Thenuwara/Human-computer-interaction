"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useCalm } from "@/lib/use-calm";

const TEXT = "Draw your home. Fill it with furniture at its real size. Then open the front door and walk through it, before anything is built.";
const WORDS = TEXT.split(" ");

function Word({ word, from, scroll }: { word: string; from: number; scroll: MotionValue<number> }) {
  const opacity = useTransform(scroll, [from, from + 0.12], [0.45, 1]);
  return <motion.span style={{ opacity }}>{word} </motion.span>;
}

/** What Prism does, lit up word by word while scrolling. */
export function Statement() {
  const calm = useCalm();
  const text = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: text, offset: ["start 0.85", "end 0.45"] });
  return (
    <section className="px-6 py-28 md:py-48">
      <p ref={text} className="mx-auto max-w-5xl text-center text-[clamp(2rem,5vw,4.25rem)] leading-[1.15]" style={{ fontFamily: "var(--font-italiana)" }}>
        {calm ? TEXT : WORDS.map((word, i) => <Word key={i} word={word} from={(i / WORDS.length) * 0.88} scroll={scrollYProgress} />)}
      </p>
    </section>
  );
}

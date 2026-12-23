"use client";

import { motion } from "framer-motion";

/** A heading whose words slide up from behind a line, one after another. */
export function Rise({ id, text, className = "" }: { id?: string; text: string; className?: string }) {
  return (
    <motion.h2 id={id} aria-label={text} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }} transition={{ staggerChildren: 0.08 }} className={`text-[clamp(2.75rem,7vw,6.5rem)] leading-[1.02] ${className}`} style={{ fontFamily: "var(--font-italiana)" }}>
      {text.split(" ").map((word, i) => (
        <span key={i} aria-hidden className="-mb-[0.15em] mr-[0.25em] inline-block overflow-hidden pb-[0.15em] align-bottom">
          <motion.span variants={{ hidden: { y: "115%" }, visible: { y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } } }} className="inline-block">{word}</motion.span>
        </span>
      ))}
    </motion.h2>
  );
}

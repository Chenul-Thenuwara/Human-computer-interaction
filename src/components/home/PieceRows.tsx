"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useCalm } from "@/lib/use-calm";
import { Rise } from "./Rise";

/** A taste of the built-in library, no piece twice. */
const ROWS = [
  [
    ["B07QFP5W3W", "Sofas"], ["B073P36T7M", "Floor lamps"], ["m_arch", "Mirrors"], ["o_371090c279ff", "Pianos"], ["B07B7DFM2G", "Coffee tables"], ["potted_plant_01", "Plants"],
    ["o_c3bb117172b2", "Fireplaces"], ["o_7c9a27067957", "Baths"], ["B07B4GVMDC", "Ottomans"], ["o_7529dc05f048", "Christmas trees"], ["mantel_clock_01", "Clocks"], ["B07DMLG8Y4", "Desks"],
  ],
  [
    ["B07HSDNSL9", "Beds"], ["l_rings", "Chandeliers"], ["B075X4N4S4", "Armchairs"], ["o_430b9e535448", "Fountains"], ["k_fridge_wide", "Kitchens"], ["antique_ceramic_vase_01", "Vases"],
    ["o_4a201fe7f1a5", "Trees"], ["w_glass", "Wardrobes"], ["o_6b0a3a894a66", "Garden dining"], ["o_fc511e1bbc16", "Ornaments"], ["o_81fe61e043ba", "Games"], ["o_56ad0cebc568", "Barbecues"],
  ],
];

function Row({ pieces, scroll, back }: { pieces: string[][]; scroll: MotionValue<number>; back?: boolean }) {
  const x = useTransform(scroll, [0, 1], back ? ["-45%", "-5%"] : ["-5%", "-45%"]);
  return (
    <motion.ul style={{ x }} className="flex w-max gap-4 md:gap-6">
      {pieces.map(([id, name], i) => (
        <li key={id} className={`group relative size-40 overflow-hidden bg-[#5f7369] transition-colors duration-300 hover:bg-[#f3b5a1] md:size-60 ${i % 3 === 1 ? "rounded-full" : i % 3 === 2 ? "rounded-b-3xl rounded-t-full" : "rounded-3xl"}`}>
          <Image src={`/library/thumbs/${id}.webp`} alt="" fill sizes="15rem" className="object-contain p-8 pb-12 transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-110 motion-reduce:transition-none md:p-12 md:pb-16" />
          <p className="absolute inset-x-0 bottom-3 text-center font-medium transition-colors group-hover:text-[#10251f] md:bottom-6 md:text-lg">{name}</p>
        </li>
      ))}
    </motion.ul>
  );
}

/** Two rows of furniture that pass each other as the page scrolls. */
export function PieceRows() {
  const calm = useCalm();
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end start"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.4 });
  const still = useTransform(scrollYProgress, () => 0);
  const scroll = calm ? still : smooth;
  return (
    <section ref={section} aria-labelledby="pieces" className="overflow-x-clip py-24 md:py-36">
      <div className="mx-auto mb-12 max-w-4xl px-6 text-center">
        <Rise id="pieces" text="Thousands of pieces to place" />
        <p className="mx-auto mt-4 max-w-md text-lg text-white/80">Furniture, lighting, ornaments and garden pieces, each a 3D model at its real size.</p>
      </div>
      <div className="space-y-4 md:space-y-6">{ROWS.map((pieces, i) => <Row key={i} pieces={pieces} scroll={scroll} back={i % 2 === 1} />)}</div>
      <p className="mt-12 text-center"><Link href="/gallery" className="inline-flex min-h-12 items-center rounded-full border border-white/50 px-8 transition-colors hover:bg-white hover:text-[#233529]">Browse the collection</Link></p>
    </section>
  );
}

"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useMotionValue, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useCalm } from "@/lib/use-calm";
import { Rise } from "./Rise";

const STEPS = [
  { title: "Draw the plan", text: "Set the size of every room, give walls any shape, and add doors, windows, stairs and a roof." },
  { title: "Furnish it", text: "Drag in sofas, kitchens, lamps and plants at their real size, then try colours and materials." },
  { title: "Walk through it", text: "Look around at eye height, climb the stairs, and see each room in daylight and after dark." },
];

const WALLS = ["M20 20H580V400H20Z", "M340 20V150M340 215V400", "M340 250H440M505 250H580"];
const OPENINGS = ["M340 215A65 65 0 0 0 275 150H340", "M440 250A65 65 0 0 1 505 315V250", "M90 20H270M90 26H270M90 14H270", "M580 80V190M574 80V190M586 80V190"];
/** x, y, width, height, corner radius */
const PIECES: [number, number, number, number, number][] = [
  [60, 330, 190, 58, 10], [70, 336, 82, 34, 6], [158, 336, 82, 34, 6], [108, 238, 94, 52, 26], [36, 220, 48, 70, 10], [280, 300, 44, 44, 22],
  [420, 40, 130, 150, 8], [428, 46, 54, 32, 6], [488, 46, 54, 32, 6], [380, 40, 32, 32, 4], [360, 330, 60, 58, 12], [500, 340, 70, 48, 4],
];

function Line({ d, draw, width }: { d: string; draw: MotionValue<number>; width: number }) {
  // A line without length still shows its round or square ends as a dot
  const opacity = useTransform(draw, value => (value > 0.002 ? 1 : 0));
  return <motion.path d={d} style={{ pathLength: draw, opacity }} strokeWidth={width} />;
}

/** Squared paper with the plan sketched on it, so there is something to look at before the drawing starts. */
const Paper = () => (
  <>
    <defs><pattern id="paper" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#9fbda9" strokeOpacity=".16" strokeWidth=".6" /></pattern></defs>
    <rect x="0" y="0" width="600" height="420" rx="10" fill="url(#paper)" stroke="#9fbda9" strokeOpacity=".25" />
    <g strokeOpacity=".4" strokeWidth="1.5" strokeDasharray="5 7" strokeLinecap="butt">{WALLS.map(d => <path key={d} d={d} />)}</g>
  </>
);

function Piece({ box: [x, y, width, height, rx], index, scroll }: { box: (typeof PIECES)[number]; index: number; scroll: MotionValue<number> }) {
  const from = 0.36 + index * 0.02;
  const opacity = useTransform(scroll, [from, from + 0.05], [0, 1]);
  const drop = useTransform(scroll, [from, from + 0.08], [-26, 0]);
  return <motion.rect x={x} y={y} width={width} height={height} rx={rx} style={{ opacity, y: drop }} fill="#f3b5a1" fillOpacity=".16" stroke="#f3b5a1" strokeWidth="1.5" />;
}

/** A floor plan that draws itself, fills with furniture and turns into the finished room. */
function Drawing({ scroll }: { scroll: MotionValue<number> }) {
  const walls = useTransform(scroll, [0, 0.22], [0, 1]);
  const openings = useTransform(scroll, [0.2, 0.32], [0, 1]);
  const sizes = useTransform(scroll, [0.26, 0.32], [0, 1]);
  const clipPath = useTransform(scroll, [0.68, 0.88], ["inset(100% 28% 0% 28% round 400px 400px 0px 0px)", "inset(0% 0% 0% 0% round 24px 24px 24px 24px)"]);
  const zoom = useTransform(scroll, [0.68, 1], [1.3, 1]);
  return (
    <div className="relative aspect-[600/440] w-full">
      <svg viewBox="0 0 600 440" fill="none" stroke="#e6efe8" strokeLinecap="square" className="absolute inset-0 size-full" aria-hidden>
        <Paper />
        {WALLS.map(d => <Line key={d} d={d} draw={walls} width={7} />)}
        {OPENINGS.map(d => <Line key={d} d={d} draw={openings} width={1.5} />)}
        {PIECES.map((box, i) => <Piece key={i} box={box} index={i} scroll={scroll} />)}
        <motion.g style={{ opacity: sizes }} stroke="#9fbda9" strokeWidth="1">
          <path d="M20 424H336M344 424H580M20 418v12M336 418v12M344 418v12M580 418v12" />
          <g stroke="none" fill="#9fbda9" fontSize="15" textAnchor="middle"><text x="178" y="439">5.20 m</text><text x="462" y="439">3.80 m</text></g>
        </motion.g>
      </svg>
      <motion.div style={{ clipPath }} className="absolute inset-0">
        <motion.div style={{ scale: zoom }} className="absolute inset-0"><Image src="/home/walk-living-room.webp" alt="" fill quality={85} sizes="(max-width: 1024px) 130vw, 60rem" className="object-cover" /></motion.div>
      </motion.div>
    </div>
  );
}

function Step({ index, scroll }: { index: number; scroll: MotionValue<number> }) {
  const [from, to] = [[0, 0.34], [0.34, 0.68], [0.68, 1]][index];
  const opacity = useTransform(scroll, [from - 0.04, from, to, to + 0.04], [index ? 0.6 : 1, 1, 1, index < 2 ? 0.6 : 1]);
  const line = useTransform(scroll, [from, to], [0, 1]);
  const { title, text } = STEPS[index];
  return (
    <motion.li style={{ opacity }} className="relative py-3 pl-6 md:py-5">
      <span aria-hidden className="absolute inset-y-0 left-0 w-px bg-white/20" />
      <motion.span aria-hidden style={{ scaleY: line }} className="absolute inset-y-0 left-0 w-0.5 origin-top bg-[#f3b5a1]" />
      <h3 className="text-2xl md:text-4xl" style={{ fontFamily: "var(--font-italiana)" }}>{title}</h3>
      <p className="mt-1 max-w-md text-base text-white/85 md:mt-2 md:text-lg">{text}</p>
    </motion.li>
  );
}

const Layout = ({ scroll }: { scroll: MotionValue<number> }) => (
  <div className="mx-auto grid w-full max-w-7xl items-center gap-6 px-5 lg:landscape:grid-cols-[1fr_1.35fr] lg:landscape:gap-16 lg:landscape:px-10">
    <div className="contents lg:landscape:block">
      <Rise id="how" text="From a line to a living room" className="lg:landscape:mb-10 lg:landscape:!text-[clamp(3rem,5vw,5rem)]" />
      <ol className="order-3">{STEPS.map(({ title }, i) => <Step key={title} index={i} scroll={scroll} />)}</ol>
    </div>
    <Drawing scroll={scroll} />
  </div>
);

export function PlanToRoom() {
  const calm = useCalm();
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const done = useMotionValue(1);
  return (
    <section ref={section} aria-labelledby="how" className={calm ? "py-20" : "relative h-[380vh]"}>
      <div className={calm ? "" : "sticky top-0 flex min-h-svh items-center py-6"}><Layout scroll={calm ? done : scrollYProgress} /></div>
      <Link href="/design/new" className="sr-only focus:not-sr-only focus:absolute focus:bottom-4 focus:left-4 focus:rounded-full focus:bg-[#f3b5a1] focus:px-6 focus:py-3 focus:text-[#233529]">Start a design</Link>
    </section>
  );
}

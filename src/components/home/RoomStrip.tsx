"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { croppedPhoto } from "@/lib/photo-sizes";
import { useCalm } from "@/lib/use-calm";
import { Rise } from "./Rise";

const ROOMS = [
  { name: "Kitchens", picture: "room-kitchen" }, { name: "Bedrooms", picture: "room-bedroom" }, { name: "Bathrooms", picture: "room-bathroom" },
  { name: "Offices", picture: "room-office" }, { name: "Restaurants", picture: "room-restaurant" }, { name: "Gardens", picture: "garden-evening" },
];

function Room({ name, picture, index, scroll }: { name: string; picture: string; index: number; scroll?: MotionValue<number> }) {
  return (
    <li className={`shrink-0 snap-center ${index % 2 ? "md:mt-[10vh]" : ""}`}>
      <div className={`relative h-[48svh] w-[76vw] max-w-[34rem] overflow-hidden bg-[#1b2a24] md:h-[52svh] ${index % 2 ? "rounded-3xl" : "rounded-b-3xl rounded-t-[20rem]"}`}>
        {scroll ? <Drift scroll={scroll} picture={picture} /> : <Photo picture={picture} />}
      </div>
      <p className="mt-3 flex items-baseline gap-3 text-3xl" style={{ fontFamily: "var(--font-italiana)" }}><span aria-hidden className="text-2xl text-[#f3b5a1]" style={{ fontFamily: "var(--font-italianno)" }}>{index + 1}</span>{name}</p>
    </li>
  );
}

const Photo = ({ picture }: { picture: string }) => <Image src={`/home/${picture}.webp`} alt="" fill quality={85} sizes={croppedPhoto("40rem", "52vh")} className="object-cover" />;

/** The photo slides a little slower than its frame, as if seen through a window. */
function Drift({ picture, scroll }: { picture: string; scroll: MotionValue<number> }) {
  const x = useTransform(scroll, [0, 1], ["-7%", "7%"]);
  return <motion.div style={{ x }} className="absolute inset-y-0 -inset-x-[9%]"><Photo picture={picture} /></motion.div>;
}

const Heading = () => (
  <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 px-5 md:px-12">
    <Rise id="rooms" text="Every kind of room" />
    <Link href="/showcase/show-rooms" className="inline-flex min-h-11 items-center text-lg text-[#f3b5a1] underline-offset-8 hover:underline">Walk through these rooms</Link>
  </div>
);

/** Rooms made in Prism, moving sideways while the page scrolls down. */
export function RoomStrip() {
  const calm = useCalm();
  const section = useRef<HTMLElement>(null);
  const strip = useRef<HTMLUListElement>(null);
  const [travel, setTravel] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, value => -value * travel);
  useEffect(() => {
    if (calm || !strip.current) return;
    const measure = () => setTravel(Math.max((strip.current?.scrollWidth ?? 0) - window.innerWidth, 0));
    const watch = new ResizeObserver(measure);
    watch.observe(strip.current);
    window.addEventListener("resize", measure);
    return () => { watch.disconnect(); window.removeEventListener("resize", measure); };
  }, [calm]);

  if (calm) {
    return (
      <section aria-labelledby="rooms" className="py-20">
        <Heading />
        <ul tabIndex={0} aria-label="Rooms" className="mt-8 flex snap-x gap-6 overflow-x-auto px-5 pb-4 md:px-12">{ROOMS.map((room, i) => <Room key={room.name} {...room} index={i} />)}</ul>
      </section>
    );
  }
  return (
    <section ref={section} aria-labelledby="rooms" className="relative" style={{ height: `calc(100svh + ${travel}px)` }}>
      <div className="sticky top-0 flex h-svh flex-col justify-center gap-6 overflow-hidden">
        <Heading />
        <motion.ul ref={strip} style={{ x }} className="flex w-max gap-6 px-5 md:gap-12 md:px-12">{ROOMS.map((room, i) => <Room key={room.name} {...room} index={i} scroll={scrollYProgress} />)}</motion.ul>
      </div>
    </section>
  );
}

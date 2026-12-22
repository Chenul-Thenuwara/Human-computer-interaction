"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { exampleImage, listExamples, type Example } from "@/lib/examples";
import { Rise } from "./Rise";

/** The example homes as one long list. Pointing at a home opens its picture. */
export function HomeList() {
  const [homes, setHomes] = useState<Example[]>([]);
  useEffect(() => {
    let active = true;
    listExamples().then(found => { if (active) setHomes(found); }).catch(error => console.error("Error loading examples:", error));
    return () => { active = false; };
  }, []);
  if (!homes.length) return null;

  return (
    <section aria-labelledby="homes" className="px-5 py-24 md:px-12 md:py-40">
      <Rise id="homes" text="Homes to walk around" className="mb-10 md:mb-16" />
      <ul className="group/list border-t border-white/20">
        {homes.map(({ id, name, about }, i) => (
          <motion.li key={id} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.7, delay: i * 0.08 }} className="border-b border-white/20">
            <Link href={`/showcase/${id}`} className="group flex flex-col gap-4 py-6 transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f3b5a1] md:h-44 md:flex-row md:items-center md:gap-10 md:py-0 md:group-hover/list:opacity-45 md:hover:!opacity-100">
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl transition-[width,height,border-radius] duration-500 ease-out motion-reduce:transition-none md:aspect-auto md:h-24 md:w-24 md:shrink-0 md:rounded-b-xl md:rounded-t-[8rem] md:group-hover:h-40 md:group-hover:w-80 md:group-focus-visible:h-40 md:group-focus-visible:w-80">
                <Image src={exampleImage(id)} alt="" fill quality={85} sizes="(max-width: 768px) 100vw, 20rem" className="object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-4xl transition-colors group-hover:text-[#f3b5a1] md:text-6xl" style={{ fontFamily: "var(--font-italiana)" }}>{name}</h3>
                <p className="mt-1 text-lg text-white/80">{about}</p>
              </div>
              <ArrowUpRight className="hidden size-12 shrink-0 stroke-1 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#f3b5a1] md:block" aria-hidden />
            </Link>
          </motion.li>
        ))}
      </ul>
      <Link href="/showcase" className="mt-8 inline-flex min-h-11 items-center text-lg text-[#f3b5a1] underline-offset-8 hover:underline">All room designs</Link>
    </section>
  );
}

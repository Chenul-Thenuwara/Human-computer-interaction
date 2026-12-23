"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Avatar } from "@/components/designers/Avatar";
import { fetchDesignerProfiles, type DesignerProfile } from "@/lib/designers";
import { exampleImage } from "@/lib/examples";
import { FULL_SCREEN } from "@/lib/photo-sizes";
import { useSiteContent } from "@/lib/site-content-context";

const STEPS = [
  { title: "Tell us about your room", text: "Draw it, import a plan, or start from a design you saved. Add your style, your budget, the day you need it, and photos if you have them." },
  { title: "Choose your designer", text: "Look at their past work and pick the one whose style you like." },
  { title: "Follow along", text: "You hear when they start, when they have a question, and when it's ready. You can write to each other at any time." },
  { title: "Walk through it", text: "Open your finished home in 3D. Say what you love, point at what you'd change, and it goes back to your designer." },
];

const QUESTIONS = [
  { ask: "What do I get?", answer: "Your rooms, furnished to scale, in 3D that you can walk through by day and by night. You also get a plan to print, a list of every piece, and an estimate of what it would cost." },
  { ask: "Can I ask for changes?", answer: "Yes. Pin a comment to any piece or write a message, and your designer sends you a new version." },
  { ask: "Can I change it myself afterwards?", answer: "Yes. Make your own copy of the finished design and change anything you like. The original stays as it was." },
  { ask: "Can I cancel?", answer: "Yes, until the design is ready." },
];

export function Services() {
  const { serviceNote } = useSiteContent().content;
  const [designers, setDesigners] = useState<DesignerProfile[]>([]);
  useEffect(() => {
    let active = true;
    fetchDesignerProfiles().then(found => { if (active) setDesigners(found); }).catch(error => console.warn("Could not load the designers:", error));
    return () => { active = false; };
  }, []);

  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main>
        <section className="relative isolate flex min-h-[60dvh] items-end overflow-hidden">
          <Image src={exampleImage("courtyard-villa")} alt="" fill priority quality={85} sizes={FULL_SCREEN} className="-z-10 object-cover" />
          <div className="absolute inset-0 -z-10 bg-linear-to-tr from-night via-night/70 to-night/10" />
          <div className="mx-auto w-full max-w-[87.5rem] px-6 py-16 sm:px-8">
            <h1 className="max-w-3xl text-5xl sm:text-7xl">Let a designer furnish your home</h1>
            <p className="mt-5 max-w-xl text-xl text-white/90">Send your rooms. Get them back furnished, and walk through them before you move a single chair.</p>
            <Link href="/dashboard?request=1" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-peach px-8 font-medium text-pine hover:bg-white">Request a design</Link>
          </div>
        </section>
        <section aria-labelledby="how" className="mx-auto max-w-[87.5rem] px-6 py-20 sm:px-8 md:py-28">
          <h2 id="how" className="text-4xl sm:text-5xl">How it works</h2>
          <ol className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="border-t border-white/25 pt-5">
                <p aria-hidden className="text-6xl text-peach" style={{ fontFamily: "var(--font-italiana)" }}>{i + 1}</p>
                <h3 className="mt-3 text-2xl">{title}</h3>
                <p className="mt-2 text-lg text-white/80">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        {designers.length > 0 && (
          <section aria-labelledby="designers" className="mx-auto max-w-[87.5rem] px-6 pb-20 sm:px-8 md:pb-28">
            <h2 id="designers" className="text-4xl sm:text-5xl">Our designers</h2>
            <ul className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {designers.map(({ id, name, photoURL, intro, styles }) => (
                <li key={id}>
                  <Link href={`/designers/${id}`} className="group flex h-full items-start gap-5 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-peach">
                    <Avatar name={name} photoURL={photoURL} className="size-24 text-4xl" />
                    <span className="min-w-0">
                      <span className="block break-words text-2xl group-hover:text-peach">{name}</span>
                      {styles.length > 0 && <span className="block text-peach">{styles.join(", ")}</span>}
                      {intro && <span className="mt-2 line-clamp-3 text-white/80">{intro}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="bg-black/20">
          <div className="mx-auto grid max-w-[87.5rem] gap-12 px-6 py-20 sm:px-8 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl sm:text-5xl">Good to know</h2>
              <div className="mt-6 space-y-3 text-lg text-white/85">
                {serviceNote
                  ? <><h3 className="text-2xl text-white">What it costs</h3><p className="whitespace-pre-line">{serviceNote}</p></>
                  : <p>Designing your home yourself is free. For a designer&apos;s work, agree on the cost with them in your messages before they start.</p>}
              </div>
            </div>
            <dl className="divide-y divide-white/15 border-y border-white/15">
              {QUESTIONS.map(({ ask, answer }) => <div key={ask} className="py-5"><dt className="text-xl">{ask}</dt><dd className="mt-1 text-lg text-white/80">{answer}</dd></div>)}
            </dl>
          </div>
        </section>
        <section className="px-6 py-20 text-center">
          <h2 className="text-4xl sm:text-5xl">Rather do it yourself?</h2>
          <Link href="/design/new" className="mt-8 inline-flex min-h-12 items-center rounded-full border border-white/50 px-8 hover:bg-white hover:text-pine">Design a room</Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useSiteContent } from "@/lib/site-content-context";

const SectionTitle = ({ children }: { children: ReactNode }) => <h2 className="text-center text-4xl md:text-5xl">{children}</h2>;

export default function AboutPage() {
  const { content } = useSiteContent();
  const { images, stats, values, team, founded } = content;

  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main>
        <section className="relative flex min-h-[70dvh] items-center justify-center overflow-hidden px-6 py-20 text-center">
          {images.aboutHero && (
            <>
              <Image src={images.aboutHero} alt="" fill sizes="100vw" className="object-cover" priority />
              <div className="absolute inset-0 bg-[#0e1713]/75" />
            </>
          )}
          <div className="relative">
            <h1 className="text-[clamp(3.5rem,12vw,8rem)] leading-none">Designed</h1>
            <p className="text-[clamp(2.75rem,9vw,6rem)] leading-none text-[#f3b5a1]" style={{ fontFamily: "var(--font-italianno)" }}>with intention</p>
            <p className="mx-auto mt-8 max-w-md text-lg text-white/85">See your dream space before you commit to it.</p>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 md:py-24 lg:grid-flow-col lg:auto-cols-fr">
          {images.aboutMission && (
            <div className="relative mx-auto h-[26rem] w-full max-w-sm overflow-hidden rounded-t-full shadow-2xl">
              <Image src={images.aboutMission} alt="" fill sizes="24rem" className="object-cover" />
            </div>
          )}
          <div className="mx-auto max-w-2xl space-y-5 text-lg text-white/85">
            <h2 className="text-4xl text-white md:text-5xl">See the space before it exists</h2>
            <p>Choosing furniture is usually a leap of faith. You picture how a piece will look, hope it fits, and trust the colours to work together.</p>
            <p>Prism lets you lay out your room, furnish it and look around it in 3D before anything is delivered.</p>
            {(founded || stats.length > 0) && (
              <dl className="flex flex-wrap gap-x-10 gap-y-6 pt-4">
                {[...(founded ? [{ value: founded, label: "Founded" }] : []), ...stats].map(({ value, label }) => (
                  <div key={label} className="flex flex-col-reverse">
                    <dt className="text-base">{label}</dt>
                    <dd className="text-4xl text-[#f3b5a1]">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        {values.length > 0 && (
          <section className="bg-black/20 px-6 py-16 md:py-24">
            <SectionTitle>Our values</SectionTitle>
            <ul className="mx-auto mt-12 grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {values.map(({ title, text }) => (
                <li key={title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <h3 className="text-xl">{title}</h3>
                  {text && <p className="mt-2 text-white/80">{text}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {team.length > 0 && (
          <section className="px-6 py-16 md:py-24">
            <SectionTitle>Meet the team</SectionTitle>
            <ul className="mx-auto mt-12 flex max-w-6xl flex-wrap justify-center gap-10">
              {team.map(({ name, role, bio, image }) => (
                <li key={name} className="w-64 text-center">
                  {image && (
                    <div className="relative mx-auto mb-5 h-64 w-48 overflow-hidden rounded-t-full">
                      <Image src={image} alt="" fill sizes="12rem" className="object-cover" />
                    </div>
                  )}
                  <h3 className="text-xl">{name}</h3>
                  {role && <p className="text-[#f3b5a1]">{role}</p>}
                  {bio && <p className="mt-2 text-white/80">{bio}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="relative overflow-hidden px-6 py-20 text-center md:py-28">
          {images.aboutClosing && (
            <>
              <Image src={images.aboutClosing} alt="" fill sizes="100vw" className="object-cover" />
              <div className="absolute inset-0 bg-[#233529]/85" />
            </>
          )}
          <div className="relative space-y-8">
            <SectionTitle>Your room is waiting</SectionTitle>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/signup" className="flex min-h-12 items-center rounded-full bg-[#f3b5a1] px-8 font-medium text-[#233529] hover:bg-white">Create a free account</Link>
              <Link href="/gallery" className="flex min-h-12 items-center rounded-full border border-white/50 px-8 hover:bg-white hover:text-[#233529]">See the gallery</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10 px-6 py-8 text-center text-white/80">© {new Date().getFullYear()} Prism · <Link href="/credits" className="underline">Credits</Link></footer>
    </div>
  );
}

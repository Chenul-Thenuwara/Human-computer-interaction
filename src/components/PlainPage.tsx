import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** A page of text, such as the privacy page. */
export function PlainPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-10 text-lg text-white/85 sm:pt-16">
        <h1 className="text-5xl text-white sm:text-6xl">{title}</h1>
        <p className="mt-4 text-xl">{intro}</p>
        <div className="mt-12 space-y-10 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-peach [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:text-white [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_ul]:marker:text-peach">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

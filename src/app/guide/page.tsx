import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { GuideContents } from "./GuideContents";

export const metadata: Metadata = {
  title: "Guide",
  description: "How to draw your home, furnish it, walk through it, share it, and work with a designer.",
};

export default function GuidePage() {
  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main className="mx-auto max-w-[87.5rem] px-4 pb-20 pt-8 sm:px-8 sm:pt-14">
        <h1 className="text-5xl sm:text-6xl">Guide</h1>
        <p className="mt-3 max-w-2xl text-lg text-white/80">Short instructions for everything you can do in Prism.</p>
        <GuideContents />
      </main>
      <SiteFooter />
    </div>
  );
}

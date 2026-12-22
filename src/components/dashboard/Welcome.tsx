"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { FULL_SCREEN } from "@/lib/photo-sizes";
import { welcomeAt } from "@/lib/time-of-day";

/** Greets the person with the house as it looks at their hour of the day. Only shown once signed in, so never on the server. */
export function Welcome({ name, action }: { name: string; action: ReactNode }) {
  const [{ greeting, photo }] = useState(() => welcomeAt(new Date().getHours()));
  return (
    <div className="relative isolate overflow-hidden border-b border-white/10">
      <Image src={photo} alt="" fill priority quality={85} sizes={FULL_SCREEN} className="-z-10 object-cover object-[50%_60%]" />
      {/* Dark enough at the lower left for the words, clear at the upper right for the house */}
      <div className="absolute inset-0 -z-10 bg-linear-to-tr from-night via-night/80 to-night/50 sm:via-night/60 sm:to-night/10" />
      <div className="mx-auto flex min-h-64 max-w-[87.5rem] flex-col justify-end gap-6 px-4 pb-16 pt-20 sm:min-h-80 sm:px-8 sm:pb-20 lg:flex-row lg:items-end lg:justify-between">
        <h1 className="min-w-0 flex-1 break-words text-4xl sm:text-6xl">{greeting}, <span className="text-peach">{name}</span></h1>
        {action}
      </div>
    </div>
  );
}

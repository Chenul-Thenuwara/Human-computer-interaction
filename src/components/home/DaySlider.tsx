"use client";

import { useState } from "react";
import Image from "next/image";
import { MoonStar, Sun, Sunrise, Sunset } from "lucide-react";

export const TIMES = [
  { label: "Morning", hour: 7, file: "house-morning", icon: Sunrise }, { label: "Midday", hour: 12, file: "house-midday", icon: Sun },
  { label: "Evening", hour: 17.75, file: "house-evening", icon: Sunset }, { label: "Night", hour: 22, file: "house-night", icon: MoonStar },
];

/** The same house through the day. Dragging the slider fades from one time to the next. */
export function DaySlider() {
  const [time, setTime] = useState(1);
  const nearest = Math.round(time);
  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#10251f] shadow-2xl">
      <div role="img" aria-label={`A house designed in Prism, ${TIMES[nearest].label.toLowerCase()}`} className="relative aspect-[1000/579]">
        {TIMES.map(({ file }, i) => (
          <Image key={file} src={`/home/${file}.webp`} alt="" fill quality={85} sizes="(max-width: 1200px) 100vw, 72rem" className="object-cover transition-opacity duration-300" style={{ opacity: i === 0 ? 1 : Math.min(Math.max(time - i + 1, 0), 1) }} />
        ))}
      </div>
      <div className="p-4 md:px-8 md:py-6">
        <div role="group" aria-label="Time of day" className="grid grid-cols-4 gap-1">
          {TIMES.map(({ label, icon: Icon }, i) => (
            <button key={label} type="button" aria-pressed={nearest === i} onClick={() => setTime(i)} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 transition-colors ${nearest === i ? "bg-[#f3b5a1] font-medium text-[#233529]" : "text-white/85 hover:bg-white/10"}`}>
              <Icon className="hidden size-4 sm:block" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <input type="range" min={0} max={3} step={0.02} value={time} onChange={e => setTime(Number(e.target.value))} aria-label="Move through the day" aria-valuetext={TIMES[nearest].label} className="mt-3 h-11 w-full cursor-pointer accent-[#f3b5a1]" />
      </div>
    </div>
  );
}

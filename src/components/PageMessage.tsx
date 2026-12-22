import type { ReactNode } from "react";

/** A full page that says what went wrong and offers a way on. */
export function PageMessage({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-2xl flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      {/* An empty doorway */}
      <svg viewBox="0 0 120 150" className="h-36 text-[#f3b5a1]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M20 148V62a40 40 0 0 1 80 0v86M4 148h112" /><path d="M36 148V64a24 24 0 0 1 48 0v84" opacity="0.4" /><circle cx="76" cy="104" r="2.5" fill="currentColor" />
      </svg>
      <h1 className="text-5xl md:text-6xl">{title}</h1>
      <p className="text-lg text-white/80">{children}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">{actions}</div>
    </main>
  );
}

export const mainAction = "flex min-h-12 items-center rounded-full bg-[#f3b5a1] px-8 font-medium text-[#233529] hover:bg-white";
export const otherAction = "flex min-h-12 items-center rounded-full border border-white/50 px-8 hover:bg-white hover:text-[#233529]";

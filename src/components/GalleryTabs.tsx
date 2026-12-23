import type { ReactNode } from "react";
import Link from "next/link";

const TABS = [
  { href: "/gallery", label: "Furniture" },
  { href: "/showcase", label: "Room designs" },
];

/** The top of both gallery pages, so that switching between them moves nothing. */
export function GalleryTitle({ current, title, children }: { current: "/gallery" | "/showcase"; title: string; children: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 md:mb-10">
      <div>
        <h1 className="text-5xl md:text-7xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-lg text-white/80">{children}</p>
      </div>
      <GalleryTabs current={current} />
    </div>
  );
}

function GalleryTabs({ current }: { current: "/gallery" | "/showcase" }) {
  return (
    <nav aria-label="Gallery" className="inline-flex shrink-0 rounded-full border border-white/20 bg-white/5 p-1">
      {TABS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-full px-5 text-sm transition-colors ${href === current ? "bg-sage text-night font-medium" : "text-white/80 hover:text-white"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

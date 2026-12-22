import Link from "next/link";

const TABS = [
  { href: "/gallery", label: "Furniture" },
  { href: "/showcase", label: "Room Designs" },
];

export function GalleryTabs({ current }: { current: "/gallery" | "/showcase" }) {
  return (
    <nav aria-label="Gallery" className="inline-flex rounded-full border border-white/20 bg-white/5 p-1">
      {TABS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={`px-5 py-2.5 rounded-full text-sm transition-colors ${href === current ? "bg-white text-[#233529] font-medium" : "text-white/80 hover:text-white"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { useSiteContent } from "@/lib/site-content-context";

const LINKS = [
  { href: "/gallery", label: "Furniture" }, { href: "/showcase", label: "Room designs" }, { href: "/design/new", label: "Design a room" },
  { href: "/services", label: "Design service" }, { href: "/guide", label: "Guide" }, { href: "/about", label: "About" }, { href: "/contact", label: "Contact" }, { href: "/privacy", label: "Privacy" }, { href: "/terms", label: "Terms" }, { href: "/credits", label: "Credits" },
];
const linkClass = "flex min-h-11 items-center underline-offset-8 hover:text-peach hover:underline";

export function SiteFooter() {
  const { address, phone, email } = useSiteContent().content.contact;
  return (
    <footer className="border-t border-white/10 bg-forest px-6 py-10 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-3xl" style={{ fontFamily: "var(--font-italiana)" }}>Prism</p>
          <p className="mt-1 text-white/75">See the space before it exists.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 md:max-w-md">
          {LINKS.map(({ href, label }) => <Link key={href} href={href} className={linkClass}>{label}</Link>)}
        </nav>
        {(address || phone || email) && (
          <address className="not-italic text-white/80">
            {address && <p className="whitespace-pre-line py-2">{address}</p>}
            {phone && <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className={linkClass}>{phone}</a>}
            {email && <a href={`mailto:${email}`} className={linkClass}>{email}</a>}
          </address>
        )}
      </div>
    </footer>
  );
}

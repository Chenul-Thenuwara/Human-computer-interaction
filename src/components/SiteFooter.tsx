"use client";

import Link from "next/link";
import { useSiteContent } from "@/lib/site-content-context";

const LINKS = [
  { href: "/gallery", label: "Furniture" }, { href: "/showcase", label: "Room designs" }, { href: "/design/new", label: "Design a room" },
  { href: "/about", label: "About" }, { href: "/contact", label: "Contact" },
];

export function SiteFooter() {
  const { address, phone, email } = useSiteContent().content.contact;
  return (
    <footer className="border-t border-white/10 bg-[#10251f] px-6 py-10 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-3xl" style={{ fontFamily: "var(--font-italiana)" }}>Prism</p>
          <p className="mt-1 text-white/75">See the space before it exists.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
          {LINKS.map(({ href, label }) => <Link key={href} href={href} className="flex min-h-11 items-center underline-offset-8 hover:text-[#f3b5a1] hover:underline">{label}</Link>)}
        </nav>
        {(address || phone || email) && (
          <address className="space-y-1 not-italic text-white/80">
            {address && <p className="whitespace-pre-line">{address}</p>}
            {phone && <p><a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="hover:text-[#f3b5a1]">{phone}</a></p>}
            {email && <p><a href={`mailto:${email}`} className="hover:text-[#f3b5a1]">{email}</a></p>}
          </address>
        )}
      </div>
    </footer>
  );
}

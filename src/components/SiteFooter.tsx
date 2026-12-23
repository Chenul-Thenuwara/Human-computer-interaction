"use client";

import Link from "next/link";
import { useSiteContent } from "@/lib/site-content-context";

const GROUPS = [
  { title: "Explore", links: [["/gallery", "Furniture"], ["/showcase", "Room designs"], ["/design/new", "Design a room"], ["/services", "Design service"]] },
  { title: "Help", links: [["/guide", "Guide"], ["/about", "About"], ["/contact", "Contact"]] },
  { title: "Legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"], ["/credits", "Credits"]] },
];
const linkClass = "inline-flex min-h-11 items-center underline-offset-8 hover:text-peach hover:underline";
const headingClass = "mb-1 text-lg text-peach";

/** Must be the last thing in its page: on a page shorter than the window, `sticky` moves it down to the bottom edge. */
export function SiteFooter() {
  const { address, phone, email } = useSiteContent().content.contact;
  return (
    <footer className="sticky top-[100dvh] border-t border-white/10 bg-forest text-white">
      <div className="mx-auto max-w-[87.5rem] px-6 pb-6 pt-12 sm:px-8">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4 lg:grid-cols-[2fr_1fr_1fr_1fr_1.25fr]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <p className="text-3xl leading-none" style={{ fontFamily: "var(--font-italiana)" }}>Prism</p>
            <p className="mt-3 text-white/75">See the space before it exists.</p>
          </div>
          {GROUPS.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className={headingClass}>{title}</h2>
              <ul>{links.map(([href, label]) => <li key={href}><Link href={href} className={linkClass}>{label}</Link></li>)}</ul>
            </nav>
          ))}
          {(address || phone || email) && (
            <address className="min-w-0 not-italic">
              <h2 className={headingClass}>Visit or write</h2>
              {address && <p className="whitespace-pre-line py-2.5">{address}</p>}
              {phone && <p><a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className={linkClass}>{phone}</a></p>}
              {email && <p><a href={`mailto:${email}`} className={`${linkClass} break-all`}>{email}</a></p>}
            </address>
          )}
        </div>
        <p className="mt-10 border-t border-white/10 pt-6 text-sm text-white/75">© {new Date().getFullYear()} Prism</p>
      </div>
    </footer>
  );
}

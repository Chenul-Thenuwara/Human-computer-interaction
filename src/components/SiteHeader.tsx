"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/gallery", label: "Gallery" },
  { href: "/services", label: "Designers" },
  { href: "/guide", label: "Guide" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const account = user ? { href: "/dashboard", label: "Dashboard" } : { href: "/login", label: "Sign in" };
  const isCurrent = (href: string) => pathname === href || (href === "/gallery" && /^\/(gallery|showcase)\//.test(`${pathname}/`)) || (href === "/services" && pathname.startsWith("/designers/"));

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="page relative z-50 w-full py-4 text-white md:py-6">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="Prism home" className="py-1 text-3xl" style={{ fontFamily: "var(--font-italiana)" }}>Prism</Link>
        <nav aria-label="Main" className="hidden md:flex lg:gap-2">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined} className={`px-3 py-2 underline-offset-8 lg:px-4 hover:text-peach ${isCurrent(href) ? "text-peach underline" : ""}`}>{label}</Link>
          ))}
        </nav>
        <Link href={account.href} className="hidden min-h-11 items-center rounded-full bg-white px-6 font-medium text-pine hover:bg-peach md:flex">{account.label}</Link>
        <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)} className="-mr-2.5 grid size-11 place-items-center rounded-lg hover:bg-white/10 md:hidden">
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Main" className="absolute inset-x-3 top-full flex flex-col rounded-2xl border border-white/15 bg-forest p-3 shadow-2xl md:hidden">
          {[...LINKS, account].map(({ href, label }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={isCurrent(href) ? "page" : undefined} className={`flex min-h-12 items-center rounded-xl px-4 text-lg hover:bg-white/10 ${isCurrent(href) ? "text-peach" : ""}`}>{label}</Link>
          ))}
        </nav>
      )}
    </header>
  );
}

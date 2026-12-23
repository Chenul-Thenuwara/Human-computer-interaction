"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, Settings } from "lucide-react";
import { HelpButton } from "@/components/help/HelpButton";
import { NotificationBell } from "./NotificationBell";
import { useAuth } from "@/lib/auth-context";
import { unsavedDraft } from "@/lib/design-draft";
import { confirmLeaving } from "@/lib/use-open-editor";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

/** Header and page frame for signed-in customers and designers. `welcome` takes the place of the title. */
export function DashboardShell({ title, welcome, children }: { title?: string; welcome?: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout, isDesigner } = useAuth();
  const role = isDesigner ? "designer" : "customer";

  return (
    <div className="min-h-dvh text-white">
      <header className="border-b border-white/10 bg-forest">
        <div className="mx-auto flex max-w-[87.5rem] items-center gap-1 px-3 py-2 sm:px-8">
          <Link href="/" aria-label="Prism home" className="mr-auto px-2 py-2 text-3xl" style={{ fontFamily: "var(--font-italiana)" }}>Prism</Link>
          <nav aria-label="Account" className="flex gap-1">
            {LINKS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                className={`flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm hover:bg-white/10 ${pathname === href ? "text-peach" : "text-white/85"}`}>
                <Icon className="size-4" aria-hidden /><span className="max-sm:sr-only">{label}</span>
              </Link>
            ))}
          </nav>
          {user && <NotificationBell key={user.uid} uid={user.uid} designer={isDesigner} />}
          <HelpButton place={role} tour={role} />
          <button type="button" onClick={() => { if (confirmLeaving(unsavedDraft(user?.uid))) void logout(); }} className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm text-white/85 hover:bg-white/10">
            <LogOut className="size-4" aria-hidden /><span className="max-sm:sr-only">Sign out</span>
          </button>
        </div>
      </header>
      <main>
        {welcome}
        {/* The first cards overlap the welcome photo a little */}
        <div className={`relative mx-auto max-w-[87.5rem] space-y-10 px-4 pb-12 sm:px-8 ${welcome ? "-mt-8 sm:-mt-10" : "pt-8 sm:pt-12"}`}>
          {title && <h1 className="break-words text-4xl sm:text-5xl">{title}</h1>}
          {children}
        </div>
      </main>
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value: number | null }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse justify-end gap-1 rounded-2xl border border-white/10 bg-moss p-4 shadow-lg sm:p-6">
          <dt className="text-sm text-white/80">{label}</dt>
          <dd className="text-4xl text-peach">{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({ title, action, tour, children }: { title: string; action?: ReactNode; /** Its name in the welcome tour */ tour?: string; children: ReactNode }) {
  return (
    <section data-tour={tour} className="space-y-4">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/20 px-6 py-12 text-center text-white/80">
      <p>{children}</p>
      {action}
    </div>
  );
}

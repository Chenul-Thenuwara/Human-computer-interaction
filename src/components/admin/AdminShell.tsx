"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, FileText, History, Home, LayoutDashboard, LogOut, Mail, Settings, ShieldCheck, Sofa, User } from "lucide-react";
import AdminRoute from "@/components/AdminRoute";
import { HelpButton } from "@/components/help/HelpButton";
import { useAuth } from "@/lib/auth-context";

const LINKS = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/requests", label: "Requests", icon: ClipboardList },
  { href: "/admin/messages", label: "Messages", icon: Mail },
  { href: "/admin/users", label: "Users", icon: User },
  { href: "/admin/furniture", label: "Furniture", icon: Sofa },
  { href: "/admin/content", label: "Site content", icon: FileText },
  { href: "/admin/history", label: "History", icon: History },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function NavLinks({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return LINKS.map(({ href, label, icon: Icon }) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        data-tour={`admin-${href.split("/")[2]}`}
        aria-current={active ? "page" : undefined}
        className={`flex items-center rounded-xl border text-sm transition-colors ${compact ? "min-h-11 shrink-0 gap-2 px-3" : "gap-3 px-3 py-2.5"} ${active ? "border-white/10 bg-white/10 text-peach" : "border-transparent text-white/80 hover:bg-white/10 hover:text-white"}`}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
      </Link>
    );
  });
}

/** Navigation and access check shared by every admin page. */
export function AdminShell({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  const { user, logout } = useAuth();
  const name = user?.displayName || user?.email?.split("@")[0];
  const pathname = usePathname();
  const tabsRef = useRef<HTMLElement>(null);

  // On a phone the links don't all fit, so the open one is brought into view
  useEffect(() => {
    const tabs = tabsRef.current, open = tabs?.querySelector<HTMLElement>("[aria-current]");
    if (tabs && open) tabs.scrollLeft = open.offsetLeft - (tabs.clientWidth - open.offsetWidth) / 2;
  }, [pathname, user]);

  return (
    <AdminRoute>
      <div className="relative min-h-dvh text-white md:flex">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto border-r border-white/10 bg-black/20 md:flex">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 p-6">
            <span className="flex items-center gap-3 text-lg" style={{ fontFamily: "var(--font-italiana)" }}>
              <ShieldCheck className="size-5 text-peach" aria-hidden />
              Prism Admin
            </span>
            <Link href="/" aria-label="Go to the website" className="rounded-xl border border-white/10 p-2 text-white/80 hover:bg-white/10 hover:text-white">
              <Home className="size-4" />
            </Link>
          </div>
          <nav aria-label="Admin" className="flex-1 space-y-1 px-3 py-6"><NavLinks /></nav>
          <div className="space-y-3 border-t border-white/10 p-4">
            <div className="min-w-0 px-2">
              <p className="truncate text-sm font-medium">{name}</p>
              <p className="text-xs text-white/70">Admin</p>
            </div>
            <button type="button" onClick={logout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </div>
        </aside>

        <header className="sticky top-0 z-30 border-b border-white/10 bg-forest md:hidden">
          <div className="flex items-center justify-between px-4 pt-2">
            <Link href="/" className="py-2 text-xl" style={{ fontFamily: "var(--font-italiana)" }}>Prism Admin</Link>
            <button type="button" onClick={logout} className="flex min-h-11 items-center gap-2 px-2 text-sm text-white/80">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </div>
          <nav ref={tabsRef} aria-label="Admin" className="relative flex gap-1 overflow-x-auto px-2 pb-2"><NavLinks compact /></nav>
        </header>

        <main className="min-w-0 flex-1 px-4 py-8 md:px-8 lg:px-12">
          <div className="mx-auto max-w-7xl space-y-8">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
              <div className="min-w-0 flex-1">
                <h1 className="text-4xl">{title}</h1>
                <p className="mt-1 text-white/75">{description}</p>
              </div>
              <HelpButton place="admin" tour="admin" className="self-start sm:self-center" />
              {action && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">{action}</div>}
            </div>
            {children}
          </div>
        </main>
      </div>
    </AdminRoute>
  );
}

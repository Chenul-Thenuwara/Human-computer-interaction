"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useSiteContent } from "@/lib/site-content-context";

interface AuthShellProps {
  title: string;
  subtitle: string;
  back?: { href: string; label: string };
  children: ReactNode;
}

export function AuthShell({ title, subtitle, back = { href: "/", label: "Home" }, children }: AuthShellProps) {
  const { content } = useSiteContent();
  return (
    <div className="relative flex min-h-dvh flex-col px-4 py-4 text-white sm:px-8">
      {content.images.signIn && (
        <div className="absolute inset-0 -z-[1]">
          <Image src={content.images.signIn} alt="" fill sizes="100vw" className="object-cover" priority />
          <div className="absolute inset-0 bg-[#0e1713]/80" />
        </div>
      )}
      <Link href={back.href} className="flex min-h-11 items-center gap-2 self-start rounded-lg px-3 text-sm hover:bg-white/10">
        <ArrowLeft className="size-4" aria-hidden /> {back.label}
      </Link>
      <main className="m-auto w-full max-w-md py-6">
        <div className="rounded-2xl border border-white/15 bg-[#10251f]/95 p-6 shadow-2xl sm:p-10">
          <h1 className="text-center text-4xl">{title}</h1>
          <p className="mt-2 text-center text-white/75">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <>
      <p className="flex items-center gap-3 text-sm text-white/75 before:flex-1 before:border-b before:border-white/15 after:flex-1 after:border-b after:border-white/15">or</p>
      <button type="button" onClick={onClick} disabled={disabled} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/20 bg-white/5 text-base font-medium hover:bg-white/10 disabled:opacity-60">
        <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        Continue with Google
      </button>
    </>
  );
}

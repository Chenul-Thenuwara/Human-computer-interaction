"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { pageAfterSignIn } from "@/lib/after-sign-in";

interface AuthLinkProps { href: "/login" | "/signup"; children: string }

const Styled = ({ href, children }: { href: string; children: string }) => (
  <Link href={href} className="inline-flex min-h-11 items-center font-medium text-[#f3b5a1] underline underline-offset-4">{children}</Link>
);

function WithNext({ href, children }: AuthLinkProps) {
  const next = pageAfterSignIn(`?${useSearchParams()}`);
  return <Styled href={next ? `${href}?next=${encodeURIComponent(next)}` : href}>{children}</Styled>;
}

/** Switches between signing in and signing up, and remembers where the person was going. */
export const AuthLink = (props: AuthLinkProps) => <Suspense fallback={<Styled {...props} />}><WithNext {...props} /></Suspense>;

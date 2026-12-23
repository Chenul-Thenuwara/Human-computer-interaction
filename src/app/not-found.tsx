import type { Metadata } from "next";
import Link from "next/link";
import { mainAction, otherAction, PageMessage } from "@/components/PageMessage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <PageMessage title="No room behind this door" actions={<><Link href="/" className={mainAction}>Go to the home page</Link><Link href="/showcase" className={otherAction}>Explore homes</Link></>}>
        This page doesn&apos;t exist, or it has moved.
      </PageMessage>
      <SiteFooter />
    </>
  );
}

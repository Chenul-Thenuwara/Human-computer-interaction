import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "About",
  description: "Why we built Prism: furnish your home and walk through it before you buy anything.",
};

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}

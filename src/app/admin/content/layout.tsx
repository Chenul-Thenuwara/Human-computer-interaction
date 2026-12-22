import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Site content",
  description: "Manage Prism.",
  robots: { index: false, follow: false },
};

export default function AdminContentLayout({ children }: { children: ReactNode }) {
  return children;
}

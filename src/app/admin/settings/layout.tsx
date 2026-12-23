import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin settings",
  description: "Manage Prism.",
  robots: { index: false, follow: false },
};

export default function AdminSettingsLayout({ children }: { children: ReactNode }) {
  return children;
}

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Manage furniture",
  description: "Manage Prism.",
  robots: { index: false, follow: false },
};

export default function AdminFurnitureLayout({ children }: { children: ReactNode }) {
  return children;
}

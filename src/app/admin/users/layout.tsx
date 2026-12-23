import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Users",
  description: "Manage Prism.",
  robots: { index: false, follow: false },
};

export default function AdminUsersLayout({ children }: { children: ReactNode }) {
  return children;
}

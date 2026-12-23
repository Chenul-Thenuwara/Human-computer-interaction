import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Settings",
  description: "Your profile and password.",
  robots: { index: false, follow: false },
};

export default function DashboardSettingsLayout({ children }: { children: ReactNode }) {
  return children;
}

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Designer sign in",
  description: "Sign in as a Prism designer.",
  robots: { index: false, follow: false },
};

export default function DesignerLoginLayout({ children }: { children: ReactNode }) {
  return children;
}

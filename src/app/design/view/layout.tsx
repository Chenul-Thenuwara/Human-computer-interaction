import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Your design",
  description: "See your finished design in 3D.",
  robots: { index: false, follow: false },
};

export default function DesignViewLayout({ children }: { children: ReactNode }) {
  return children;
}

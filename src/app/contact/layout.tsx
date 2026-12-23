import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Contact",
  description: "Ask the Prism team about your room or our furniture.",
};

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}

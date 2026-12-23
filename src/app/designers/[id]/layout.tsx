import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Designer", description: "A Prism designer and the homes they made." };

export default function DesignerLayout({ children }: { children: ReactNode }) {
  return children;
}

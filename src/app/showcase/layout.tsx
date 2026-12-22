import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Room designs",
  description: "Walk through finished homes and room designs in 3D.",
};

export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return children;
}

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Furniture",
  description: "Browse thousands of 3D furniture, lamps, ornaments and garden pieces to place in your home.",
};

export default function GalleryLayout({ children }: { children: ReactNode }) {
  return children;
}

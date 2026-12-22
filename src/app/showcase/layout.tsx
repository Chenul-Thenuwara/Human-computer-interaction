import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Room Designs",
  description: "Explore room designs shared by Prism designers and view each one in 3D.",
};

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return children;
}

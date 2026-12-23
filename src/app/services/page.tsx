import type { Metadata } from "next";
import { Services } from "./Services";

export const metadata: Metadata = { title: "Design service", description: "Have a designer furnish your rooms, and walk through the result in 3D." };

export default function ServicesPage() {
  return <Services />;
}

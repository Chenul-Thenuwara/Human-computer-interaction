import type { Metadata } from "next";
import { RequestsAdmin } from "@/components/admin/RequestsAdmin";

export const metadata: Metadata = { title: "Requests", description: "Manage Prism.", robots: { index: false, follow: false } };

export default function AdminRequestsPage() {
  return <RequestsAdmin />;
}

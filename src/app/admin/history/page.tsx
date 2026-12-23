import type { Metadata } from "next";
import { HistoryAdmin } from "@/components/admin/HistoryAdmin";

export const metadata: Metadata = { title: "History", description: "Manage Prism.", robots: { index: false, follow: false } };

export default function AdminHistoryPage() {
  return <HistoryAdmin />;
}

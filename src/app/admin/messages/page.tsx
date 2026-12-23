import type { Metadata } from "next";
import { InboxAdmin } from "@/components/admin/InboxAdmin";

export const metadata: Metadata = { title: "Messages", description: "Manage Prism.", robots: { index: false, follow: false } };

export default function AdminMessagesPage() {
  return <InboxAdmin />;
}

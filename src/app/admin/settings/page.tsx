"use client";

import { AccountSettings } from "@/components/account/AccountSettings";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAuth } from "@/lib/auth-context";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  return (
    <AdminShell title="Settings" description="Your name, photo and password.">
      {user && <AccountSettings user={user} />}
    </AdminShell>
  );
}

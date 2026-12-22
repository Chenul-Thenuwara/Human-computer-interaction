"use client";

import { AccountSettings } from "@/components/account/AccountSettings";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";

export default function SettingsPage() {
  const { user } = useAuth();
  return (
    <ProtectedRoute>
      <DashboardShell title="Settings">{user && <AccountSettings user={user} />}</DashboardShell>
    </ProtectedRoute>
  );
}

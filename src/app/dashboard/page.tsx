"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import DesignerDashboard from "./DesignerDashboard";
import UserDashboard from "./UserDashboard";

function Dashboard() {
  const { isAdmin, isDesigner } = useAuth();
  const router = useRouter();

  useEffect(() => { if (isAdmin) router.replace("/admin/dashboard"); }, [isAdmin, router]);

  if (isAdmin) return <Spinner />;
  return isDesigner ? <DesignerDashboard /> : <UserDashboard />;
}

/** Customers and designers each have their own dashboard. Admins go to the admin pages. */
export default function DashboardPage() {
  return <ProtectedRoute><Dashboard /></ProtectedRoute>;
}

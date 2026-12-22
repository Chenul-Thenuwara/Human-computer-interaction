"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/notice";
import { signInAddress } from "@/lib/after-sign-in";
import { useAuth } from "@/lib/auth-context";

/** Lets only admins in. Others go to their dashboard, and people who aren't signed in to the sign-in page. */
export default function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading || isAdmin) return;
    router.replace(user ? "/dashboard" : signInAddress(window.location.pathname));
  }, [user, loading, isAdmin, router]);

  if (loading || !isAdmin) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  return children;
}

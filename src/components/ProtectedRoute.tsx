"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/notice";
import { signInAddress } from "@/lib/after-sign-in";
import { useAuth } from "@/lib/auth-context";

/** Sends people who aren't signed in to the sign-in page, and back here afterwards. */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace(signInAddress(window.location.pathname + window.location.search));
  }, [user, loading, router]);

  if (loading || !user) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  return children;
}

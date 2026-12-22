"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDesign, Design } from "@/lib/design-context";
import { useAuth } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import ProtectedRoute from "@/components/ProtectedRoute";
import { ShoppingListButton } from "@/components/design/ShoppingListButton";
import { Visualization3D } from "@/components/design/Visualization3D";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export default function ViewDesignPage() {
  const router = useRouter();
  const { currentDesign, setCurrentDesign } = useDesign();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchDesign = async () => {
      const params = new URLSearchParams(window.location.search);
      const designId = params.get("id");

      if (!designId) {
        toast.error("No design ID found");
        router.push("/dashboard");
        return;
      }

      try {
        const docRef = doc(db, "designs", designId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const fetchedDesign = docSnap.data() as Design;
          // Ensure we inject the fetched ID
          setCurrentDesign({ ...fetchedDesign, id: docSnap.id });
        } else {
          toast.error("Design not found");
          router.push("/dashboard");
        }
      } catch (error) {
        console.error("Error fetching design:", error);
        toast.error("Failed to load design");
      } finally {
        setLoading(false);
      }
    };

    fetchDesign();
  }, [router, setCurrentDesign, user]);

  if (loading || !currentDesign) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-[#0a0f0d] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#f3b5a1]/30 border-t-[#f3b5a1] rounded-full animate-spin"></div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="flex h-dvh flex-col text-white">
        <header className="flex items-center gap-2 border-b border-white/15 bg-[#10251f] px-2 py-2 sm:px-4">
          <Link href="/dashboard" aria-label="Back to dashboard" className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm hover:bg-white/10">
            <ArrowLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg">{currentDesign.name}</h1>
            {currentDesign.customerName && <p className="truncate text-sm text-white/80">Designed for {currentDesign.customerName}</p>}
          </div>
          <ShoppingListButton design={currentDesign} />
        </header>
        <main className="relative min-h-0 flex-1"><Visualization3D /></main>
      </div>
    </ProtectedRoute>
  );
}

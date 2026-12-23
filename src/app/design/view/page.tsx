"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Heart } from "lucide-react";
import { toast } from "sonner";
import { doc, getDoc } from "firebase/firestore";
import ProtectedRoute from "@/components/ProtectedRoute";
import { DesignMessages } from "@/components/dashboard/RequestMessages";
import { EstimateButton } from "@/components/design/EstimateButton";
import { Visualization3D } from "@/components/design/Visualization3D";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { DesignProvider, useDesign, type Design } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { useRequest } from "@/lib/request-messages";
import { approveDesign } from "@/lib/requests";
import { contentOf, fetchOptions, type Version } from "@/lib/versions";

const headerLink = "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm hover:bg-white/10";

function Viewer() {
  const { user } = useAuth();
  const { currentDesign, setCurrentDesign } = useDesign();
  const [problem, setProblem] = useState<{ text: string; canRetry: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const uid = user?.uid;
  const request = useRequest(currentDesign?.requestId);
  const [approving, setApproving] = useState(false);
  /** What the designer sent, and the other versions they offer */
  const [sent, setSent] = useState<Design | null>(null);
  const [options, setOptions] = useState<Version[]>([]);
  const [chosen, setChosen] = useState<Version | null>(null);
  const designId = sent?.id;
  useEffect(() => {
    if (!designId) return;
    let active = true;
    fetchOptions(designId).then(found => { if (active) setOptions(found); }).catch(error => console.warn("Could not load the other options:", error));
    return () => { active = false; };
  }, [designId]);
  const choose = (version: Version | null) => {
    setChosen(version);
    setCurrentDesign(version ? { ...sent!, ...contentOf(version) } : sent);
  };

  const approve = async () => {
    if (!request) return;
    setApproving(true);
    try {
      await approveDesign(request.id, options.length ? chosen?.name ?? "The latest version" : undefined);
      toast.success("Your designer will be happy to hear that!");
    } catch (error) {
      console.error("Error approving the design:", error);
      toast.error("That didn't work. Please try again.");
    } finally {
      setApproving(false);
    }
  };

  useEffect(() => {
    if (!uid) return;
    let active = true;
    const load = async () => {
      const id = new URLSearchParams(window.location.search).get("id");
      const found = id ? await getDoc(doc(db, "designs", id)) : null;
      if (!active) return;
      if (found?.exists()) {
        const design = { ...(found.data() as Design), id: found.id };
        setSent(design);
        setCurrentDesign(design);
      }
      else setProblem({ text: "This design doesn't exist any more.", canRetry: false });
    };
    load().catch(error => {
      console.error("Error loading the design:", error);
      if (!active) return;
      // The rules also refuse designs that were deleted
      const refused = (error as { code?: string }).code === "permission-denied";
      setProblem(refused ? { text: "You can't open this design. It may have been deleted.", canRetry: false } : { text: "The design couldn't be loaded.", canRetry: true });
    });
    return () => { active = false; };
  }, [uid, attempt, setCurrentDesign]);

  return (
    <div className="flex h-dvh flex-col text-white">
      <header className="flex items-center gap-2 border-b border-white/15 bg-forest px-2 py-2 sm:px-4">
        <Link href="/dashboard" aria-label="Back to dashboard" className={headerLink}>
          <ArrowLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">Dashboard</span>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg">{currentDesign?.name ?? "Your design"}</h1>
          {currentDesign?.customerName && <p className="truncate text-sm text-white/80">Designed for {currentDesign.customerName}</p>}
        </div>
        {request?.userId === uid && request?.status === "completed" && <Button className="h-11 px-3" onClick={approve} disabled={approving}><Heart aria-hidden /> <span className="max-sm:sr-only">I love it</span></Button>}
        <DesignMessages request={request} uid={uid} design={currentDesign} />
        {currentDesign && <EstimateButton design={currentDesign} />}
        {sent && <Link href={`/design/new?copy=${sent.id}${chosen ? `&version=${chosen.id}` : ""}`} title="Make my own copy" className={headerLink}><Copy className="size-4" aria-hidden /> <span className="max-lg:sr-only">Make my own copy</span></Link>}
      </header>
      {options.length > 0 && (
        <div role="group" aria-label="Options" className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/15 bg-forest px-2 py-2 sm:px-4">
          <span className="shrink-0 px-2 text-sm text-white/80">Compare</span>
          {[null, ...options].map(option => (
            <button key={option?.id ?? "sent"} type="button" aria-pressed={chosen === option} onClick={() => choose(option)} className={`min-h-11 shrink-0 rounded-lg px-4 text-sm ${chosen === option ? "bg-sage font-medium text-night" : "text-white/85 hover:bg-white/10"}`}>{option?.name ?? "The latest"}</button>
          ))}
        </div>
      )}
      <main className="relative min-h-0 flex-1">
        {currentDesign ? <Visualization3D /> : problem ? (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-lg">{problem.text}</p>
            {problem.canRetry && <Button size="lg" className="h-12" onClick={() => { setProblem(null); setAttempt(n => n + 1); }}>Try again</Button>}
            <Link href="/dashboard" className="flex min-h-11 items-center text-peach underline underline-offset-4">Back to your dashboard</Link>
          </div>
        ) : <Spinner label="Loading the design" />}
      </main>
    </div>
  );
}

export default function ViewDesignPage() {
  // Its own provider, so looking at a design never replaces the one open in the editor
  return (
    <ProtectedRoute>
      <DesignProvider><Viewer /></DesignProvider>
    </ProtectedRoute>
  );
}

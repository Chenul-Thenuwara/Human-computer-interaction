"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Visualization3D } from "@/components/design/Visualization3D";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { DesignProvider, useDesign } from "@/lib/design-context";
import { openLink } from "@/lib/design-links";
import { entryToDesign } from "@/lib/showcase-data";

function Viewer() {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const { currentDesign, setCurrentDesign } = useDesign();
  const [author, setAuthor] = useState("");
  const [problem, setProblem] = useState<"gone" | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);

  // The provider resets when the account changes, so wait until sign-in has settled
  const uid = user?.uid;
  useEffect(() => {
    if (loading) return;
    let active = true;
    openLink(id)
      .then(entry => {
        if (!active) return;
        if (!entry) return setProblem("gone");
        setAuthor(entry.designerName);
        setCurrentDesign(entryToDesign(entry));
      })
      .catch(error => {
        console.error("Error opening the link:", error);
        if (active) setProblem("failed");
      });
    return () => { active = false; };
  }, [id, loading, uid, attempt, setCurrentDesign]);

  return (
    <div className="flex h-dvh flex-col text-white">
      <header className="flex items-center gap-4 border-b border-white/15 bg-forest px-4 py-2 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center text-2xl" style={{ fontFamily: "var(--font-italiana)" }}>Prism</Link>
        <div className="min-w-0 flex-1 border-l border-white/20 pl-4">
          <h1 className="truncate text-lg">{currentDesign?.name ?? "Shared design"}</h1>
          {author && <p className="truncate text-sm text-white/80">By {author}</p>}
        </div>
        <Link href="/design/new" className="flex min-h-11 shrink-0 items-center rounded-lg bg-peach px-4 font-medium text-pine hover:bg-white">Design your own</Link>
      </header>
      <main className="relative min-h-0 flex-1">
        {currentDesign ? <Visualization3D /> : problem ? (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-lg">{problem === "gone" ? "This link doesn't work any more. Ask the person who sent it for a new one." : "The design couldn't be loaded."}</p>
            {problem === "failed" && <Button size="lg" className="h-12" onClick={() => { setProblem(null); setAttempt(n => n + 1); }}>Try again</Button>}
            <Link href="/showcase" className="flex min-h-11 items-center text-peach underline underline-offset-4">See room designs</Link>
          </div>
        ) : <Spinner label="Loading the design" />}
      </main>
    </div>
  );
}

export default function SharedDesignPage() {
  return <DesignProvider><Viewer /></DesignProvider>;
}

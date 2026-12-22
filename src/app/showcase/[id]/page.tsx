"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Visualization3D } from "@/components/design/Visualization3D";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/lib/auth-context";
import { DesignProvider, useDesign } from "@/lib/design-context";
import { copyExample, listExamples } from "@/lib/examples";
import { fetchShowcaseEntry, unshareDesign } from "@/lib/showcase";

export default function ShowcaseEntryPage() {
  // Its own provider, so viewing a shared design never replaces one being edited
  return (
    <DesignProvider>
      <Viewer />
    </DesignProvider>
  );
}

function Viewer() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading, isAdmin } = useAuth();
  const { currentDesign, setCurrentDesign } = useDesign();
  const [designerName, setDesignerName] = useState("");
  /** One of the homes that come with the app, which nobody can take down */
  const [example, setExample] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);

  // The provider resets when the account changes, so wait until sign-in has settled
  const uid = user?.uid;
  useEffect(() => {
    if (loading) return;
    let active = true;
    const load = async () => {
      const examples = await listExamples().catch(() => []);
      if (examples.some(example => example.id === id)) {
        const home = await copyExample(id);
        if (active) { setExample(true); setCurrentDesign(home); }
        return null;
      }
      return { entry: await fetchShowcaseEntry(id) };
    };
    load()
      .then(found => {
        if (!active || !found) return;
        const { entry } = found;
        if (!entry) {
          setProblem("This room design is no longer shared.");
          return;
        }
        setDesignerName(entry.designerName);
        setCurrentDesign({
          id: entry.id, name: entry.title, customerName: "", rooms: entry.rooms, roof: entry.roof, outdoor: entry.outdoor,
          createdAt: entry.sharedAt, updatedAt: entry.sharedAt,
        });
      })
      .catch(error => {
        console.error("Error loading the shared design:", error);
        if (active) setProblem("This room design couldn't be loaded. Please try again later.");
      });
    return () => { active = false; };
  }, [id, loading, uid, setCurrentDesign]);

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await unshareDesign(id);
      toast.success("Removed from the gallery");
      router.push("/showcase");
    } catch (error) {
      console.error("Error removing the shared design:", error);
      toast.error("The design could not be removed. Please try again.");
      setRemoving(false);
    }
  };

  return (
    <div className="h-dvh flex flex-col text-white">
      <header className="flex items-center gap-4 px-4 sm:px-6 py-4 border-b border-white/10 bg-[#10251f]">
        <Link href="/showcase" className="flex items-center gap-2 rounded-lg px-3 py-2 text-white/80 hover:text-white hover:bg-white/10">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> <span className="max-sm:sr-only">Room designs</span>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-medium truncate">{currentDesign?.name ?? "Room design"}</h1>
          {designerName && <p className="text-sm text-white/70 truncate">By {designerName}</p>}
        </div>
        {example && <Link href={`/design/new?example=${id}`} className="flex min-h-11 shrink-0 items-center rounded-lg bg-[#f3b5a1] px-4 font-medium text-[#233529] hover:bg-white">Make it yours</Link>}
        {isAdmin && currentDesign && !example && (
          <Button variant="outline" className="border-white/20" onClick={() => setConfirming(true)}>Remove</Button>
        )}
      </header>
      <main className="relative flex-1">
        {problem ? (
          <div role="alert" className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p>{problem}</p>
            <Link href="/showcase" className="flex min-h-11 items-center underline underline-offset-4 text-[#f3b5a1]">See all room designs</Link>
          </div>
        ) : currentDesign ? (
          <Visualization3D />
        ) : (
          <div role="status" aria-label="Loading room design" className="h-full flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-white/20 border-t-[#f3b5a1] rounded-full animate-spin" />
          </div>
        )}
      </main>
      {confirming && (
        <Modal
          title="Remove from the gallery?"
          description="The designer keeps their own copy and can share it again."
          onClose={() => setConfirming(false)}
          busy={removing}
        >
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={removing}>Cancel</Button>
            <Button onClick={handleRemove} disabled={removing} className="bg-red-700 text-white hover:bg-red-600">
              {removing ? "Removing..." : "Remove"}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

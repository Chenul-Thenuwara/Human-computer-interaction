"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Plus } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell, Empty, Section, Stats } from "@/components/dashboard/DashboardShell";
import { DesignList } from "@/components/dashboard/DesignList";
import { Examples } from "@/components/dashboard/Examples";
import { NewRequestDialog } from "@/components/dashboard/NewRequestDialog";
import { ClosedRequests, RequestCard } from "@/components/dashboard/RequestCard";
import { UnsavedDesign } from "@/components/dashboard/UnsavedDesign";
import { Welcome } from "@/components/dashboard/Welcome";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { firstName } from "@/lib/first-name";
import { useMyDesigns, useRequests } from "@/lib/use-dashboard-data";
import { approveDesign, isClosed } from "@/lib/requests";
import { useOpenEditor } from "@/lib/use-open-editor";
import type { DesignRequest } from "@/types/design";

export default function UserDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const openEditor = useOpenEditor();
  /** True for a new request, or the request to change or send again */
  const [requesting, setRequesting] = useState<boolean | DesignRequest>(() => new URLSearchParams(window.location.search).get("request") === "1");
  const [designerId] = useState(() => new URLSearchParams(window.location.search).get("designer") ?? undefined);
  const mine = useMyDesigns(user?.uid);
  const { requests, status, retry } = useRequests(user?.uid, "userId");

  const create = () => openEditor(null);

  const approve = async (id: string) => {
    try {
      await approveDesign(id);
      toast.success("Your designer will be happy to hear that!");
    } catch (error) {
      console.error("Error approving the design:", error);
      toast.error("That didn't work. Please try again.");
    }
  };

  if (!user) return null;
  // A declined request waits for the customer's next step, so it isn't put away
  const current = requests.filter(request => request.status !== "cancelled");
  const cancelled = requests.filter(request => request.status === "cancelled");
  const card = (request: DesignRequest) => (
    <RequestCard
      key={request.id}
      request={request}
      uid={user.uid}
      title={(request.rooms ?? []).map(room => room.name).join(", ") || "Design request"}
      onEdit={() => setRequesting(request)}
      action={isClosed(request) ? <Button className="h-11 basis-full" onClick={() => setRequesting(request)}>Ask another designer</Button>
        : request.designId && request.status !== "in_progress" && (
          <>
            <Button className={`h-11 ${request.status === "completed" ? "flex-1" : "basis-full"}`} onClick={() => router.push(`/design/view?id=${request.designId}`)}>View design</Button>
            {request.status === "completed" && <Button variant="outline" className="h-11 flex-1" onClick={() => approve(request.id)}><Heart aria-hidden /> I love it</Button>}
          </>
        )}
    />
  );
  const count = (...wanted: DesignRequest["status"][]) => (status === "ready" ? requests.filter(request => wanted.includes(request.status)).length : null);

  return (
    <DashboardShell
      welcome={
        <Welcome name={firstName(user)} action={
          <div className="flex shrink-0 flex-wrap gap-3">
            <Button size="lg" data-tour="new-design" className="h-12" onClick={create}><Plus aria-hidden /> New design</Button>
            <Button size="lg" variant="outline" data-tour="request-design" className="h-12 border-white/50 bg-forest/90" onClick={() => setRequesting(true)}>Request a design</Button>
          </div>
        } />
      }
    >
      <UnsavedDesign />
      <Stats items={[
        { label: "Saved designs", value: mine.status === "ready" ? mine.designs.length : null },
        { label: "Requests waiting", value: count("pending") },
        { label: "Being designed", value: count("in_progress", "changes") },
        { label: "Ready to view", value: count("completed", "approved") },
      ]} />

      <Section title="My design requests">
        {status === "loading" ? <Spinner label="Loading requests" />
          : status === "error" ? <Empty action={<Button variant="outline" onClick={retry}>Try again</Button>}>Your requests couldn&apos;t be loaded.</Empty>
          : requests.length === 0 ? <Empty action={<Button size="lg" onClick={() => setRequesting(true)}>Request a design</Button>}>Send your room to a designer and get it back furnished in 3D.</Empty>
          : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {current.map(card)}
            </ul>
          )}
        <ClosedRequests count={cancelled.length}>{cancelled.map(card)}</ClosedRequests>
      </Section>

      <Section title="My designs"><DesignList data={mine} onCreate={create} /></Section>
      <Examples />
      {requesting && <NewRequestDialog user={user} from={typeof requesting === "object" ? requesting : undefined} designerId={designerId} onClose={() => setRequesting(false)} />}
    </DashboardShell>
  );
}

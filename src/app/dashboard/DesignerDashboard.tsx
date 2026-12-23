"use client";

import { Plus } from "lucide-react";
import { DashboardShell, Empty, Section, Stats } from "@/components/dashboard/DashboardShell";
import { DesignList } from "@/components/dashboard/DesignList";
import { Examples } from "@/components/dashboard/Examples";
import { RequestCard } from "@/components/dashboard/RequestCard";
import { TaskPlanner } from "@/components/dashboard/TaskPlanner";
import { UnsavedDesign } from "@/components/dashboard/UnsavedDesign";
import { Welcome } from "@/components/dashboard/Welcome";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { firstName } from "@/lib/first-name";
import { useMyDesigns, useRequests } from "@/lib/use-dashboard-data";
import { useOpenEditor } from "@/lib/use-open-editor";
import type { DesignRequest } from "@/types/design";

export default function DesignerDashboard() {
  const { user } = useAuth();
  const openEditor = useOpenEditor();
  const mine = useMyDesigns(user?.uid);
  const { requests, status, retry } = useRequests(user?.uid, "designerId");
  const isDone = (request: DesignRequest) => request.status === "completed";
  // People waiting for changes come first
  const open = requests.filter(request => !isDone(request)).sort((a, b) => Number(b.status === "changes") - Number(a.status === "changes"));
  const delivered = requests.filter(isDone);
  const month = new Date().toISOString().slice(0, 7);

  const create = () => openEditor(null);

  if (!user) return null;
  const designsReady = mine.status === "ready";
  const requestsReady = status === "ready";

  return (
    <DashboardShell
      welcome={<Welcome name={firstName(user)} action={<Button size="lg" data-tour="new-design" className="h-12 self-start lg:self-auto" onClick={create}><Plus aria-hidden /> New design</Button>} />}
    >
      <UnsavedDesign />
      <Stats items={[
        { label: "Open requests", value: requestsReady ? open.length : null },
        { label: "Completed requests", value: requestsReady ? delivered.length : null },
        { label: "Saved designs", value: designsReady ? mine.designs.length : null },
        { label: "Updated this month", value: designsReady ? mine.designs.filter(d => d.updatedAt.startsWith(month)).length : null },
      ]} />

      <Section title="Customer requests" tour="requests">
        {status === "loading" ? <Spinner label="Loading requests" />
          : status === "error" ? <Empty action={<Button variant="outline" onClick={retry}>Try again</Button>}>The requests couldn&apos;t be loaded.</Empty>
          : open.length === 0 ? <Empty>No open requests. New ones appear here as soon as they arrive.</Empty>
          : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {open.map(request => (
                <RequestCard key={request.id} request={request} uid={user.uid} title={request.customerName || "Customer request"} action={
                  <Button className="h-11 flex-1" onClick={() => openEditor(null, `?requestId=${request.id}`)}>
                    {request.status === "pending" ? "Accept and start" : request.status === "changes" ? "Make the changes" : "Continue design"}
                  </Button>
                } />
              ))}
            </ul>
          )}
      </Section>

      {delivered.length > 0 && (
        <Section title="Delivered">
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {delivered.map(request => (
              <RequestCard key={request.id} request={request} uid={user.uid} title={request.customerName || "Customer request"} action={
                <Button variant="outline" className="h-11 flex-1" onClick={() => openEditor(null, `?requestId=${request.id}`)}>Open design</Button>
              } />
            ))}
          </ul>
        </Section>
      )}

      <Section title="Tasks" tour="tasks"><TaskPlanner uid={user.uid} /></Section>
      <Section title="My designs"><DesignList data={mine} onCreate={create} showCustomer /></Section>
      <Examples />
    </DashboardShell>
  );
}

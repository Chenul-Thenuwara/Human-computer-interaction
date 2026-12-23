"use client";

import { Plus } from "lucide-react";
import { DashboardShell, Empty, Section, Stats } from "@/components/dashboard/DashboardShell";
import { DesignList } from "@/components/dashboard/DesignList";
import { Examples } from "@/components/dashboard/Examples";
import { ClosedRequests, RequestCard } from "@/components/dashboard/RequestCard";
import { TaskPlanner } from "@/components/dashboard/TaskPlanner";
import { UnsavedDesign } from "@/components/dashboard/UnsavedDesign";
import { Welcome } from "@/components/dashboard/Welcome";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { firstName } from "@/lib/first-name";
import { useMyDesigns, useRequests } from "@/lib/use-dashboard-data";
import { byUrgency, isClosed, isOpen, isSent } from "@/lib/requests";
import { useOpenEditor } from "@/lib/use-open-editor";
import type { DesignRequest } from "@/types/design";

export default function DesignerDashboard() {
  const { user } = useAuth();
  const openEditor = useOpenEditor();
  const mine = useMyDesigns(user?.uid);
  const { requests, status, retry } = useRequests(user?.uid, "designerId");
  const open = requests.filter(isOpen).sort(byUrgency);
  const delivered = requests.filter(isSent);
  const closed = requests.filter(isClosed);
  const month = new Date().toISOString().slice(0, 7);

  const create = () => openEditor(null);
  const start = (request: DesignRequest) => openEditor(null, `?requestId=${request.id}`);
  const title = (request: DesignRequest) => request.customerName || "Customer request";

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
                // New requests are accepted or declined in their details, after a look at them
                <RequestCard key={request.id} request={request} uid={user.uid} title={title(request)} onStart={() => start(request)} action={request.status !== "pending" && (
                  <Button className="h-11 basis-full" onClick={() => start(request)}>{request.status === "changes" ? "Make the changes" : "Continue design"}</Button>
                )} />
              ))}
            </ul>
          )}
        <ClosedRequests count={closed.length}>{closed.map(request => <RequestCard key={request.id} request={request} uid={user.uid} title={title(request)} />)}</ClosedRequests>
      </Section>

      {delivered.length > 0 && (
        <Section title="Delivered">
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {delivered.map(request => (
              <RequestCard key={request.id} request={request} uid={user.uid} title={title(request)} action={
                <Button variant="outline" className="h-11 basis-full" onClick={() => start(request)}>Open design</Button>
              } />
            ))}
          </ul>
        </Section>
      )}

      <Section title="Tasks" tour="tasks"><TaskPlanner uid={user.uid} requests={open} /></Section>
      <Section title="My designs"><DesignList data={mine} onCreate={create} showCustomer /></Section>
      <Examples />
    </DashboardShell>
  );
}

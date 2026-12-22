"use client";

import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { DashboardShell, Empty, Section, Stats } from "@/components/dashboard/DashboardShell";
import { DesignList } from "@/components/dashboard/DesignList";
import { Examples } from "@/components/dashboard/Examples";
import { RequestCard } from "@/components/dashboard/RequestCard";
import { TaskPlanner } from "@/components/dashboard/TaskPlanner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { useDesign } from "@/lib/design-context";
import { useMyDesigns, useRequests } from "@/lib/use-dashboard-data";

export default function DesignerDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentDesign } = useDesign();
  const mine = useMyDesigns(user?.uid);
  const { requests, status, retry } = useRequests(user?.uid, "designerId");
  const open = requests.filter(request => request.status !== "completed");
  const month = new Date().toISOString().slice(0, 7);

  const create = () => {
    setCurrentDesign(null);
    router.push("/design/new");
  };

  if (!user) return null;
  const designsReady = mine.status === "ready";
  const requestsReady = status === "ready";

  return (
    <DashboardShell
      title={`Hello, ${user.displayName || user.email?.split("@")[0]}`}
      action={<Button size="lg" className="h-12" onClick={create}><Plus aria-hidden /> New design</Button>}
    >
      <Stats items={[
        { label: "Open requests", value: requestsReady ? open.length : null },
        { label: "Completed requests", value: requestsReady ? requests.length - open.length : null },
        { label: "Saved designs", value: designsReady ? mine.designs.length : null },
        { label: "Updated this month", value: designsReady ? mine.designs.filter(d => d.updatedAt.startsWith(month)).length : null },
      ]} />

      <Section title="Customer requests">
        {status === "loading" ? <Spinner label="Loading requests" />
          : status === "error" ? <Empty action={<Button variant="outline" onClick={retry}>Try again</Button>}>The requests couldn&apos;t be loaded.</Empty>
          : open.length === 0 ? <Empty>No open requests. New ones appear here as soon as they arrive.</Empty>
          : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {open.map(request => (
                <RequestCard key={request.id} request={request} title={request.customerName || "Customer request"} action={
                  // A full page load clears any design that is still open in the editor
                  <Button className="h-11 w-full" onClick={() => window.location.assign(`/design/new?requestId=${request.id}`)}>
                    {request.status === "pending" ? "Accept and start" : "Continue design"}
                  </Button>
                } />
              ))}
            </ul>
          )}
      </Section>

      <Section title="Tasks"><TaskPlanner uid={user.uid} /></Section>
      <Section title="My designs"><DesignList data={mine} onCreate={create} showCustomer /></Section>
      <Examples />
    </DashboardShell>
  );
}

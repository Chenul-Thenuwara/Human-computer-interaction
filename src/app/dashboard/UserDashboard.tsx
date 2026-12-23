"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { DashboardShell, Empty, Section, Stats } from "@/components/dashboard/DashboardShell";
import { DesignList } from "@/components/dashboard/DesignList";
import { Examples } from "@/components/dashboard/Examples";
import { NewRequestDialog } from "@/components/dashboard/NewRequestDialog";
import { RequestCard } from "@/components/dashboard/RequestCard";
import { UnsavedDesign } from "@/components/dashboard/UnsavedDesign";
import { Welcome } from "@/components/dashboard/Welcome";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { firstName } from "@/lib/first-name";
import { useMyDesigns, useRequests } from "@/lib/use-dashboard-data";
import { useOpenEditor } from "@/lib/use-open-editor";
import type { DesignRequest } from "@/types/design";

export default function UserDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const openEditor = useOpenEditor();
  const [requesting, setRequesting] = useState(() => new URLSearchParams(window.location.search).get("request") === "1");
  const mine = useMyDesigns(user?.uid);
  const { requests, status, retry } = useRequests(user?.uid, "userId");

  const create = () => openEditor(null);

  if (!user) return null;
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
        { label: "Ready to view", value: count("completed") },
      ]} />

      <Section title="My design requests">
        {status === "loading" ? <Spinner label="Loading requests" />
          : status === "error" ? <Empty action={<Button variant="outline" onClick={retry}>Try again</Button>}>Your requests couldn&apos;t be loaded.</Empty>
          : requests.length === 0 ? <Empty action={<Button size="lg" onClick={() => setRequesting(true)}>Request a design</Button>}>Send your room to a designer and get it back furnished in 3D.</Empty>
          : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {requests.map(request => (
                <RequestCard
                  key={request.id}
                  request={request}
                  uid={user.uid}
                  title={(request.rooms ?? []).map(room => room.name).join(", ") || "Design request"}
                  action={(request.status === "completed" || request.status === "changes") && request.designId && (
                    <Button className="h-11 flex-1" onClick={() => router.push(`/design/view?id=${request.designId}`)}>View design</Button>
                  )}
                />
              ))}
            </ul>
          )}
      </Section>

      <Section title="My designs"><DesignList data={mine} onCreate={create} /></Section>
      <Examples />
      {requesting && <NewRequestDialog user={user} onClose={() => setRequesting(false)} />}
    </DashboardShell>
  );
}

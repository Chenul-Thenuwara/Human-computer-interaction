"use client";

import { useRouter } from "next/navigation";
import { DesignActions } from "@/components/design/DesignActions";
import { RoomPlanPreview } from "@/components/design/RoomPlanPreview";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/notice";
import { useDesign } from "@/lib/design-context";
import { normalizeDesign } from "@/lib/normalize-design";
import type { useMyDesigns } from "@/lib/use-dashboard-data";
import { Empty } from "./DashboardShell";

export function DesignList({ data, onCreate, showCustomer = false }: { data: ReturnType<typeof useMyDesigns>; onCreate: () => void; showCustomer?: boolean }) {
  const router = useRouter();
  const { setCurrentDesign } = useDesign();
  const { designs, status, retry, remove } = data;

  if (status === "loading") return <Spinner label="Loading designs" />;
  if (status === "error") return <Empty action={<Button variant="outline" onClick={retry}>Try again</Button>}>Your designs couldn&apos;t be loaded.</Empty>;
  if (designs.length === 0) return <Empty action={<Button size="lg" onClick={onCreate}>Create a design</Button>}>You haven&apos;t saved any designs yet.</Empty>;

  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {designs.map(design => {
        const { rooms } = normalizeDesign(design);
        const items = rooms.reduce((total, room) => total + room.furniture.length, 0);
        return (
          <li key={design.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5">
            <RoomPlanPreview rooms={rooms} className="h-44 w-full bg-black/20 p-4" />
            <div className="flex flex-1 flex-col gap-4 p-5">
              <div className="flex-1">
                <h3 className="break-words text-lg">{design.name || "Untitled Design"}</h3>
                <p className="text-sm text-white/80">
                  {showCustomer && design.customerName && `For ${design.customerName} · `}
                  {rooms.length} {rooms.length === 1 ? "room" : "rooms"} · {items} {items === 1 ? "item" : "items"}
                </p>
                <p className="text-sm text-white/75">Updated {new Date(design.updatedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button className="h-11 flex-1" aria-label={`Open ${design.name || "Untitled Design"}`} onClick={() => { setCurrentDesign(design); router.push("/design/new"); }}>Open</Button>
                <DesignActions design={design} onDeleted={() => remove(design.id)} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

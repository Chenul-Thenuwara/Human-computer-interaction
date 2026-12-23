import type { RoomData } from "@/lib/design-context";
import { isCover } from "@/lib/cover";
import { cn } from "@/components/ui/utils";
import { RoomPlanPreview } from "./RoomPlanPreview";

/** The cover chosen for a design, or a small drawing of its plan. */
export function DesignPicture({ cover, rooms, className }: { cover?: string; rooms: RoomData[]; className?: string }) {
  if (!isCover(cover)) return <RoomPlanPreview rooms={rooms} className={cn("bg-black/20 p-6", className)} />;
  // eslint-disable-next-line @next/next/no-img-element -- it is part of the page already, so there is nothing to optimise
  return <img src={cover} alt="" className={cn("object-cover", className)} />;
}

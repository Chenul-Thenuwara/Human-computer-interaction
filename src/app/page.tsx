import { Closing } from "@/components/home/Closing";
import { DayAndNight } from "@/components/home/DayAndNight";
import { Hero } from "@/components/home/Hero";
import { HomeList } from "@/components/home/HomeList";
import { PieceRows } from "@/components/home/PieceRows";
import { PlanToRoom } from "@/components/home/PlanToRoom";
import { RoomStrip } from "@/components/home/RoomStrip";
import { Statement } from "@/components/home/Statement";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-clip text-white">
      <SiteHeader />
      <main>
        <Hero />
        <Statement />
        <DayAndNight />
        <PlanToRoom />
        <RoomStrip />
        <PieceRows />
        <HomeList />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}

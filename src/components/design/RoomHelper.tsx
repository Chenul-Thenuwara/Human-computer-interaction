import { useDeferredValue, useMemo } from "react";
import { CircleCheck, Lightbulb, Plus, TriangleAlert, WandSparkles } from "lucide-react";
import type { SpaceProblem } from "@/lib/clearance";
import type { FurnitureItem, RoomData } from "@/lib/design-context";
import { estimatePiece, formatEstimate } from "@/lib/estimate";
import { suggestPieces } from "@/lib/similar";
import { useMoney } from "@/lib/use-money";
import { Button } from "../ui/button";
import { ImageWithFallback } from "../ui/image-with-fallback";
import { PanelSection } from "./RoomPanel";

/** What stands in the way in this room, a better arrangement, and what is still missing. */
export function RoomHelper({ data, problems, catalog, onArrange, onShow, onAdd }: {
  data: RoomData; problems: SpaceProblem[]; catalog: FurnitureItem[];
  onArrange: () => void; onShow: (problem: SpaceProblem) => void; onAdd: (item: FurnitureItem) => void;
}) {
  const money = useMoney();
  const calm = useDeferredValue(data);
  const missing = useMemo(() => suggestPieces(calm, catalog), [calm, catalog]);
  const furnished = data.furniture.length > 0;
  if (!furnished && !missing.length) return null;
  return (
    <>
      {furnished && (
        <section aria-label="Room check" className="space-y-3 border-b border-white/10 p-4">
          <Button type="button" variant="outline" className="h-11 w-full" onClick={onArrange}><WandSparkles aria-hidden /> Arrange it for me</Button>
          {problems.length === 0 ? (
            <p role="status" className="flex items-center gap-2 text-sm text-white/85"><CircleCheck className="size-4 shrink-0 text-sage" aria-hidden /> Doors open and there is space to walk.</p>
          ) : (
            <ul className="space-y-1.5">
              {problems.map(problem => {
                const Icon = problem.level === "stop" ? TriangleAlert : Lightbulb;
                return (
                  <li key={problem.id}>
                    <button type="button" onClick={() => onShow(problem)} className="flex min-h-11 w-full items-start gap-2.5 rounded-lg bg-white/5 px-3 py-2.5 text-left text-sm hover:bg-white/10">
                      <Icon className={`mt-0.5 size-4 shrink-0 ${problem.level === "stop" ? "text-amber-300" : "text-sage"}`} aria-label={problem.level === "stop" ? "Problem" : "Tip"} /> <span>{problem.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {missing.length > 0 && (
        <PanelSection title="Still missing something?" open={!furnished}>
          <ul className="space-y-2">
            {missing.map(item => (
              <li key={item.id}>
                <button type="button" aria-label={`Add ${item.name}`} onClick={() => onAdd(item)} className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-2 text-left text-sm hover:border-peach/60 hover:bg-white/10">
                  {item.imageUrl && <ImageWithFallback src={item.imageUrl} alt="" className="size-12 shrink-0 rounded-lg bg-lichen object-contain" />}
                  <span className="min-w-0 flex-1"><span className="line-clamp-2">{item.name}</span><span className="block text-xs text-peach">{formatEstimate(estimatePiece(item, money), money)}</span></span>
                  <Plus className="size-5 shrink-0 text-white/80" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-white/70">Picked to go with the colours and style of this room.</p>
        </PanelSection>
      )}
    </>
  );
}

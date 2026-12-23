"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, PiggyBank } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { applySavings, planForBudget, type BudgetPlan } from "@/lib/budget-plan";
import type { Design, FurnitureItem, RoomData } from "@/lib/design-context";
import { estimatePiece, formatEstimate, formatMoney, roundEstimate, type HomeEstimate, type Money } from "@/lib/estimate";
import { fetchFurnitureFromDB } from "@/lib/furniture";
import { loadLibrary } from "@/lib/library";
import { BudgetMeter } from "./BudgetMeter";

const Piece = ({ item, money }: { item: FurnitureItem; money: Money }) => (
  <span className="flex min-w-0 flex-1 items-center gap-2.5">
    {item.imageUrl && <ImageWithFallback src={item.imageUrl} alt="" className="size-11 shrink-0 rounded-lg bg-lichen object-contain" />}
    <span className="min-w-0"><span className="line-clamp-2 break-words">{item.name}</span><span className="block text-white/75">{formatEstimate(estimatePiece(item, money), money)}</span></span>
  </span>
);

/** The furniture against a budget, with cheaper pieces that look alike when it costs too much. */
export function BudgetHelp({ design, estimate, money, budget: asked, onApply }: { design: Design; estimate: HomeEstimate; money: Money; budget?: number; onApply: (rooms: RoomData[]) => void }) {
  const [own, setOwn] = useState("");
  const [typed, setTyped] = useState(0);
  const [plan, setPlan] = useState<BudgetPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const budget = asked || typed;
  const inside = useMemo(() => design.rooms.flatMap(({ furniture }) => furniture).filter(item => item.position).reduce((sum, item) => sum + estimatePiece(item, money), 0), [design.rooms, money]);

  const find = async () => {
    setBusy(true);
    try {
      const [store, library] = await Promise.all([fetchFurnitureFromDB().catch(() => []), loadLibrary()]);
      setPlan(planForBudget(design.rooms, [...store, ...library.items], money, budget, estimate.furniture - inside));
    } catch (error) {
      console.error("Error looking for cheaper pieces:", error);
      toast.error("The furniture couldn't be loaded. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const apply = () => {
    if (!plan?.savings) return;
    onApply(applySavings(design.rooms, plan.savings));
    setPlan(null);
    toast.success(`${plan.savings.length} ${plan.savings.length === 1 ? "piece was" : "kinds of pieces were"} swapped. Undo brings them back.`);
  };
  const setBudget = (e: FormEvent) => { e.preventDefault(); setTyped(Math.max(0, Number(own) || 0)); setPlan(null); };

  return (
    <section aria-label="Budget" className="mt-4 rounded-xl border border-white/15 p-4">
      {!asked && (
        <form onSubmit={setBudget} className="flex flex-wrap items-end gap-3">
          <Field label={`Your budget for furniture, in ${money.currency}`} className="min-w-48 flex-1"><input type="number" inputMode="numeric" min={1} max={1e12} step="any" value={own} onChange={e => setOwn(e.target.value)} className={fieldClass} /></Field>
          <Button type="submit" variant="outline" className="h-12 max-sm:w-full" disabled={!Number(own)}>Compare</Button>
        </form>
      )}
      {budget > 0 && <BudgetMeter spent={estimate.furniture} budget={budget} money={money} className={asked ? "" : "mt-4"} />}
      {budget > 0 && estimate.furniture > budget && !plan && <Button type="button" variant="outline" className="mt-3 h-11" disabled={busy} onClick={find}><PiggyBank aria-hidden /> {busy ? "Looking…" : "Find cheaper pieces that look alike"}</Button>}
      {plan && !plan.savings && <p role="status" className="mt-3 text-sm">Even with the cheapest similar pieces it stays at about {formatMoney(roundEstimate(plan.total), money)}. Leaving something out helps more.</p>}
      {plan?.savings && (
        <div className="mt-4">
          <p role="status" className="text-sm">{plan.savings.length === 1 ? "This swap brings" : `These ${plan.savings.length} swaps bring`} the furniture to about {formatMoney(roundEstimate(plan.total), money)}.</p>
          <ul className="mt-2 divide-y divide-white/10">
            {plan.savings.map(({ from, to, ids, saves }) => (
              <li key={ids[0]} className="py-3 text-sm">
                <div className="flex items-center gap-2 max-sm:flex-col max-sm:items-stretch"><Piece item={from} money={money} /><ArrowRight className="size-4 shrink-0 text-peach max-sm:rotate-90 max-sm:self-center" aria-label="becomes" /><Piece item={to} money={money} /></div>
                <p className="mt-1.5 text-sage">Saves about {formatMoney(roundEstimate(saves), money)}{ids.length > 1 && ` on ${ids.length} pieces`}</p>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-3"><Button type="button" className="h-11" onClick={apply}>Make {plan.savings.length === 1 ? "this swap" : "these swaps"}</Button><Button type="button" variant="ghost" className="h-11" onClick={() => setPlan(null)}>No, thanks</Button></div>
        </div>
      )}
    </section>
  );
}

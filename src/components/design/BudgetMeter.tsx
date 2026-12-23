import { formatMoney, formatRange, roundEstimate, type Money } from "@/lib/estimate";

/** How close the furniture comes to what the customer wants to spend. */
export function BudgetMeter({ spent, budget, money, className = "" }: { spent: number; budget: number; money: Money; className?: string }) {
  const share = budget > 0 ? spent / budget : 0, over = spent - budget;
  const color = share > 1 ? "bg-red-400" : share > 0.9 ? "bg-amber-300" : "bg-sage";
  return (
    <div className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <span>Furniture {formatRange(spent, money)}</span>
        <span className="text-white/80">Budget {formatMoney(budget, money)}</span>
      </div>
      <div role="meter" aria-label="Part of the budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(share * 100))} aria-valuetext={`${Math.round(share * 100)} percent`} className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/35">
        <div className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${color}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
      </div>
      <p className={`mt-1.5 text-sm ${share > 1 ? "text-red-200" : "text-white/80"}`}>
        {share > 1 ? `About ${formatMoney(roundEstimate(over), money)} over the budget` : `About ${formatMoney(roundEstimate(-over), money)} left`}
      </p>
    </div>
  );
}

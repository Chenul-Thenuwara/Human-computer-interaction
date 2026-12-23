"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ClipboardList } from "lucide-react";
import { PhotoList } from "@/components/dashboard/Photos";
import { RequestFacts } from "@/components/dashboard/RequestDetails";
import { isClosed, urgency } from "@/lib/requests";
import type { Design } from "@/lib/design-context";
import { estimateHome } from "@/lib/estimate";
import { useMoney } from "@/lib/use-money";
import type { DesignRequest } from "@/types/design";
import { BudgetMeter } from "./BudgetMeter";

/** What the customer asked for, one press away while designing. */
export function RequestBrief({ request, design }: { request: DesignRequest; design: Pick<Design, "rooms" | "outdoor"> }) {
  const money = useMoney();
  const spent = useMemo(() => (request.budget ? estimateHome(design, money).furniture : 0), [request.budget, design, money]);
  const [open, setOpen] = useState(false);
  const pressing = urgency(request);
  return (
    <section aria-label="What your customer asked for" className="shrink-0 border-b border-white/15 bg-moss text-sm">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-3 px-3 text-left hover:bg-white/5 sm:px-5">
        <ClipboardList className="size-4 shrink-0 text-peach" aria-hidden />
        <span className="shrink-0 font-medium">{isClosed(request) ? "This request was cancelled" : `What ${request.customerName || "your customer"} asked for`}</span>
        <span className="min-w-0 flex-1 truncate text-white/80">{!open && request.specialNotes}</span>
        {!!request.budget && <span className={`shrink-0 rounded-full px-2.5 py-0.5 tabular-nums ${spent > request.budget ? "bg-red-400/20 text-red-100" : "bg-white/10 text-white/90"}`}><span className="max-sm:hidden">Budget used </span>{Math.round((spent / request.budget) * 100)}%</span>}
        {pressing && <span className="shrink-0 text-peach">{pressing}</span>}
        <ChevronDown className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="max-h-[35dvh] space-y-4 overflow-y-auto px-3 pb-4 pt-1 text-base sm:px-5">
          <RequestFacts request={request} />
          {!!request.budget && <BudgetMeter spent={spent} budget={request.budget} money={money} className="max-w-md" />}
          <p className="max-w-4xl whitespace-pre-line break-words">{request.specialNotes || "No notes."}</p>
          <PhotoList photos={request.photos} />
        </div>
      )}
    </section>
  );
}

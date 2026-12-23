"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Calculator, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Modal } from "@/components/ui/modal";
import type { Design, RoomData } from "@/lib/design-context";
import { estimateHome, formatEstimate, formatRange, type HomeEstimate, type ListRow, type Money } from "@/lib/estimate";
import { levelCount, levelName, roomsOn } from "@/lib/levels";
import { useMoney } from "@/lib/use-money";
import { useMeasures } from "@/lib/units";
import { BudgetHelp } from "./BudgetHelp";
import { PlanSheet } from "./PlanSheet";

type Measures = ReturnType<typeof useMeasures>;
const sizeOf = ({ size }: ListRow, measures: Measures) => measures.size(size.width, size.depth, size.height);
const NOTE = "These are rough estimates from typical prices, to help you plan. Real prices depend on where you live, who you buy from and the quality you choose.";

const parts = ({ furniture, garden, building, area }: HomeEstimate, measures: Measures) => [
  { label: "Furniture and decoration", amount: furniture },
  { label: "Garden and outside", amount: garden },
  { label: `Building, ${measures.area(area)} of floor`, amount: building },
].filter(({ amount }) => amount > 0);

/** The pages that come out of the printer, or go into a PDF. Hidden on screen. */
function PrintedDesign({ design, estimate, money }: { design: Design; estimate: HomeEstimate; money: Money }) {
  const measures = useMeasures();
  const floors = Array.from({ length: levelCount(design.rooms) }, (_, level) => ({ level, rooms: roomsOn(design.rooms, level) })).filter(({ rooms }) => rooms.length);
  return createPortal(
    <div id="print-sheet">
      <header>
        <h1>{design.name}</h1>
        <p>{design.customerName && `For ${design.customerName} · `}{new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</p>
      </header>
      {floors.map(({ level, rooms }) => <PlanSheet key={level} rooms={rooms} numbers={estimate.numbers} title={floors.length > 1 ? levelName(level) : "Floor plan"} />)}
      <section>
        <h2>What it could cost</h2>
        <table>
          <thead><tr><th>No.</th><th>Item</th><th>Size (W × D × H)</th><th>Where</th><th>Qty</th><th>Estimate</th></tr></thead>
          <tbody>
            {estimate.rows.map(row => (
              <tr key={row.number}>
                <td>{row.number}</td><td>{row.name}</td><td>{sizeOf(row, measures)}</td><td>{row.rooms.join("; ")}</td><td>{row.count}</td><td>{formatEstimate(row.amount, money) || "–"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {parts(estimate, measures).map(({ label, amount }) => <tr key={label}><td colSpan={5}>{label}</td><td>{formatRange(amount, money)}</td></tr>)}
            <tr><td colSpan={5}>Whole home</td><td>{formatRange(estimate.total, money)}</td></tr>
          </tfoot>
        </table>
        <p>{NOTE}</p>
      </section>
    </div>,
    document.body,
  );
}

interface EstimateProps { design: Design; /** What the customer wants to spend on furniture */ budget?: number; /** Left out where the design can only be looked at */ onChange?: (rooms: RoomData[]) => void }

export function EstimateDialog({ design, budget, onChange, onClose }: EstimateProps & { onClose: () => void }) {
  const money = useMoney();
  const measures = useMeasures();
  const estimate = useMemo(() => estimateHome(design, money), [design, money]);
  const pieces = estimate.rows.reduce((sum, { count }) => sum + count, 0);

  // Browsers suggest the page title as the name of the PDF
  const print = () => {
    const title = document.title;
    document.title = `${design.name} - plan and estimate`;
    window.print();
    document.title = title;
  };

  return (
    <Modal title="Cost estimate" description={`About what ${design.name} would cost, with ${pieces} ${pieces === 1 ? "piece" : "pieces"}.`} onClose={onClose} className="max-w-3xl">
      <dl className="mt-5 divide-y divide-white/10 rounded-xl bg-black/20 px-4">
        {parts(estimate, measures).map(({ label, amount }) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4 py-3"><dt className="text-white/80">{label}</dt><dd className="tabular-nums">{formatRange(amount, money)}</dd></div>
        ))}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-3 text-xl"><dt>Whole home</dt><dd className="font-medium tabular-nums text-peach">{formatRange(estimate.total, money)}</dd></div>
      </dl>
      <p className="mt-3 text-sm text-white/75">{NOTE}</p>
      {onChange && estimate.furniture > 0 && <BudgetHelp design={design} estimate={estimate} money={money} budget={budget} onApply={onChange} />}
      {estimate.rows.length === 0 ? <p className="py-8 text-center text-white/80">Nothing has been placed yet.</p> : (
        <ul className="mt-5 max-h-[40dvh] divide-y divide-white/10 overflow-y-auto pr-2" tabIndex={0} aria-label="Pieces">
          {estimate.rows.map(row => (
            <li key={row.number} className="flex items-center gap-3 py-3">
              <span className="w-6 shrink-0 text-right text-sm text-white/70">{row.number}</span>
              {row.imageUrl && <ImageWithFallback src={row.imageUrl} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg bg-lichen object-contain" />}
              <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words font-medium">{row.count > 1 && `${row.count} × `}{row.name}</p>
                  <p className="text-sm text-white/75">{sizeOf(row, measures)} · {row.rooms.join(", ")}</p>
                </div>
                <p className="shrink-0 tabular-nums text-peach sm:text-right sm:text-white">{formatEstimate(row.amount, money) || "–"}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <p className="mr-auto max-w-xs text-sm text-white/75">For a PDF, choose “Save as PDF” in the print window.</p>
        <Button type="button" size="lg" onClick={print}><Printer aria-hidden /> Print or save PDF</Button>
      </div>
      <PrintedDesign design={design} estimate={estimate} money={money} />
    </Modal>
  );
}

/** Opens the list of everything in the design, what it could cost, and a plan to print. */
export function EstimateButton({ className = "", ...props }: EstimateProps & { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} aria-label="Cost estimate" title="Cost estimate" className={`h-11 px-3 ${className}`}><Calculator aria-hidden /> <span className="hidden lg:inline">Cost estimate</span></Button>
      {open && <EstimateDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

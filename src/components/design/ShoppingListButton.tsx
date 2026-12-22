"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ClipboardList, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import type { Design, FurnitureItem } from "@/lib/design-context";
import { fetchFurnitureFromDB } from "@/lib/furniture";
import { levelCount, levelName, roomsOn } from "@/lib/levels";
import { shoppingList, type ListRow, type ShoppingList } from "@/lib/shopping-list";
import { formatPrice } from "@/lib/site-content";
import { useSiteContent } from "@/lib/site-content-context";
import { PlanSheet } from "./PlanSheet";

const STOCK: Record<ListRow["stock"], string> = { available: "In stock", "out-of-stock": "Out of stock", removed: "No longer sold", "not-sold": "Not sold in the shop" };
const sizeOf = ({ size }: ListRow) => `${[size.width, size.depth, size.height].map(value => Math.round(value * 100)).join(" × ")} cm`;
const leftOut = ({ unpriced }: ShoppingList) => (unpriced ? `${unpriced} ${unpriced === 1 ? "piece has" : "pieces have"} no price and ${unpriced === 1 ? "is" : "are"} not in the total.` : "");

/** The pages that come out of the printer, or go into a PDF. Hidden on screen. */
function PrintedDesign({ design, list, currency }: { design: Design; list: ShoppingList; currency: string }) {
  const floors = Array.from({ length: levelCount(design.rooms) }, (_, level) => ({ level, rooms: roomsOn(design.rooms, level) })).filter(({ rooms }) => rooms.length);
  return createPortal(
    <div id="print-sheet">
      <header>
        <h1>{design.name}</h1>
        <p>{design.customerName && `For ${design.customerName} · `}{new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</p>
      </header>
      {floors.map(({ level, rooms }) => <PlanSheet key={level} rooms={rooms} numbers={list.numbers} title={floors.length > 1 ? levelName(level) : "Floor plan"} />)}
      <section>
        <h2>Shopping list</h2>
        <table>
          <thead><tr><th>No.</th><th>Item</th><th>Size (W × D × H)</th><th>Where</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>
            {list.rows.map(row => (
              <tr key={row.number}>
                <td>{row.number}</td><td>{row.name}<br /><small>{STOCK[row.stock]}</small></td><td>{sizeOf(row)}</td><td>{row.rooms.join("; ")}</td>
                <td>{row.count}</td><td>{formatPrice(row.price, currency) || "–"}</td><td>{row.amount === null ? "–" : formatPrice(String(row.amount), currency)}</td>
              </tr>
            ))}
          </tbody>
          {list.total > 0 && <tfoot><tr><td colSpan={6}>Total</td><td>{formatPrice(String(list.total), currency)}</td></tr></tfoot>}
        </table>
        <p>{leftOut(list)}</p>
      </section>
    </div>,
    document.body,
  );
}

function ShoppingListDialog({ design, onClose }: { design: Design; onClose: () => void }) {
  const { currency } = useSiteContent().content;
  const [catalog, setCatalog] = useState<FurnitureItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    fetchFurnitureFromDB().then(items => { if (active) setCatalog(items); }).catch(error => {
      console.error("Error loading prices:", error);
      if (active) { setFailed(true); setCatalog([]); }
    });
    return () => { active = false; };
  }, []);
  const list = useMemo(() => shoppingList(design, catalog ?? [], currency), [design, catalog, currency]);
  const pieces = list.rows.reduce((sum, { count }) => sum + count, 0);

  // Browsers suggest the page title as the name of the PDF
  const print = () => {
    const title = document.title;
    document.title = `${design.name} - plan and shopping list`;
    window.print();
    document.title = title;
  };

  return (
    <Modal title="Shopping list" description={`${pieces} ${pieces === 1 ? "piece" : "pieces"} in ${design.name}`} onClose={onClose} className="max-w-3xl">
      {!catalog ? <p role="status" className="py-10 text-center text-white/80">Checking prices…</p> : list.rows.length === 0 ? (
        <p className="py-10 text-center text-white/80">Nothing has been placed yet.</p>
      ) : (
        <>
          {failed && <div className="mt-4"><Notice tone="error">Today&apos;s prices and stock couldn&apos;t be loaded. The list shows the prices saved with the design.</Notice></div>}
          <ul className="mt-5 max-h-[50dvh] divide-y divide-white/10 overflow-y-auto pr-2" tabIndex={0} aria-label="Pieces">
            {list.rows.map(row => (
              <li key={row.number} className="flex items-center gap-3 py-3">
                <span className="w-6 shrink-0 text-right text-sm text-white/70">{row.number}</span>
                {row.imageUrl && <ImageWithFallback src={row.imageUrl} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg bg-[#6b7f75] object-contain" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{row.count > 1 && `${row.count} × `}{row.name}</p>
                  <p className="text-sm text-white/75">{sizeOf(row)} · {row.rooms.join(", ")}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p>{row.amount !== null ? formatPrice(String(row.amount), currency) : formatPrice(row.price, currency) || "–"}</p>
                  <p className={`text-sm ${row.stock === "out-of-stock" || row.stock === "removed" ? "text-amber-200" : "text-white/70"}`}>{STOCK[row.stock]}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-baseline justify-between border-t border-white/20 pt-4 text-xl">
            <span>Total</span><strong className="text-[#f3b5a1]">{list.total > 0 ? formatPrice(String(list.total), currency) : "–"}</strong>
          </div>
          {leftOut(list) && <p className="mt-1 text-sm text-white/75">{leftOut(list)}</p>}
        </>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <p className="mr-auto max-w-xs text-sm text-white/75">For a PDF, choose “Save as PDF” in the print window.</p>
        <Button type="button" variant="ghost" size="lg" onClick={onClose}>Close</Button>
        <Button type="button" size="lg" onClick={print} disabled={!catalog}><Printer aria-hidden /> Print or save PDF</Button>
      </div>
      {catalog && <PrintedDesign design={design} list={list} currency={currency} />}
    </Modal>
  );
}

/** Opens the list of everything in the design, with prices and a plan to print. */
export function ShoppingListButton({ design }: { design: Design }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} aria-label="Shopping list" className="h-11 px-3"><ClipboardList aria-hidden /> <span className="hidden lg:inline">Shopping list</span></Button>
      {open && <ShoppingListDialog design={design} onClose={() => setOpen(false)} />}
    </>
  );
}

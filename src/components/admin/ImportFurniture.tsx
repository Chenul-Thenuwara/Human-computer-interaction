"use client";

import { useState } from "react";
import { collection, doc, writeBatch } from "firebase/firestore";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { categoryLabel } from "@/lib/catalog";
import type { FurnitureItem } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { readFurniture, SAMPLE_CSV, type CsvRow } from "@/lib/furniture-csv";
import type { Category } from "@/lib/site-content";
import { useMeasures } from "@/lib/units";

/** Adds many pieces at once from a spreadsheet. */
export function ImportFurniture({ categories, onAdded, onClose }: { categories: Category[]; onAdded: (items: FurnitureItem[]) => void; onClose: () => void }) {
  const { size } = useMeasures();
  const [rows, setRows] = useState<CsvRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const good = rows?.filter(({ item }) => item) ?? [], bad = rows?.filter(({ item }) => !item) ?? [];

  const read = async (file: File) => {
    setError(null);
    setRows(null);
    if (file.size > 2 * 1024 * 1024) return setError("The file is too big. It can be up to 2 MB.");
    const result = readFurniture(await file.text(), categories);
    if ("error" in result) setError(result.error); else setRows(result.rows);
  };
  const sample = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", SAMPLE_CSV.replace("Benches", categories[0]?.label ?? "Benches")], { type: "text/csv" }));
    link.download = "furniture.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      const batch = writeBatch(db);
      const added = good.map(({ item }) => { const place = doc(collection(db, "furniture")); batch.set(place, item!); return { ...item!, id: place.id }; });
      await batch.commit();
      onAdded(added);
    } catch (problem) {
      console.error("Error importing furniture:", problem);
      setError("Nothing was added. Please try again.");
      setBusy(false);
    }
  };

  return (
    <Modal title="Import furniture" description="From a spreadsheet saved as CSV. Everything is added as a draft, so you can add photos and 3D models before anyone sees it." onClose={onClose} busy={busy} className="max-w-3xl">
      <div className="mt-6 space-y-5">
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/40 bg-black/20 px-5 hover:border-white/70 focus-within:ring-2 focus-within:ring-peach">
            <Upload className="size-4" aria-hidden /> {rows ? "Choose another file" : "Choose a file"}
            <input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void read(file); }} />
          </label>
          <Button type="button" variant="ghost" className="h-12" onClick={sample}><Download aria-hidden /> Get an example file</Button>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {bad.length > 0 && (
          <div className="rounded-xl border border-amber-300/40 bg-amber-300/10 p-4 text-sm">
            <p className="font-medium">{bad.length === 1 ? "This row is left out:" : `These ${bad.length} rows are left out:`}</p>
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">{bad.map(({ line, name, problem }) => <li key={line}>Row {line}{name && `, ${name}`}: {problem}.</li>)}</ul>
          </div>
        )}
        {good.length > 0 && (
          <ul aria-label="Pieces to add" tabIndex={0} className="max-h-72 divide-y divide-white/10 overflow-y-auto rounded-xl bg-black/20 px-4 text-sm">
            {good.map(({ line, item }) => <li key={line} className="flex items-center gap-3 py-2.5"><span className="size-5 shrink-0 rounded border border-white/30" style={{ backgroundColor: item!.color }} aria-hidden /><span className="min-w-0 flex-1 break-words">{item!.name}</span><span className="shrink-0 text-right text-white/75">{categoryLabel(item!.type, categories)}<br />{size(item!.width, item!.depth, item!.height)}</span></li>)}
          </ul>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="button" size="lg" onClick={add} disabled={busy || !good.length}>{busy ? "Adding…" : good.length ? `Add ${good.length} ${good.length === 1 ? "draft" : "drafts"}` : "Add drafts"}</Button>
        </div>
      </div>
    </Modal>
  );
}

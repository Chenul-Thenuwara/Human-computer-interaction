"use client";

import { useEffect, useState } from "react";
import { addDoc, collection, doc, writeBatch } from "firebase/firestore";
import { Copy, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { ImportFurniture } from "@/components/admin/ImportFurniture";
import { FurnitureForm } from "@/components/admin/FurnitureForm";
import { Empty } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/notice";
import { categoriesIn, categoryLabel } from "@/lib/catalog";
import type { FurnitureItem } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { fetchFurnitureFromDB } from "@/lib/furniture";
import { estimatePiece, formatEstimate } from "@/lib/estimate";
import { useSiteContent } from "@/lib/site-content-context";
import { logChange } from "@/lib/admin-log";
import { useMeasures } from "@/lib/units";
import { useMoney } from "@/lib/use-money";

const DRAFTS = "*drafts";
const describe = (items: { name: string }[]) => (items.length === 1 ? items[0].name : `${items.length} pieces`);

export default function AdminFurniturePage() {
  const { content } = useSiteContent();
  const money = useMoney();
  const [items, setItems] = useState<FurnitureItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<FurnitureItem | "new" | null>(null);
  const { size } = useMeasures();
  const [category, setCategory] = useState("");
  const [importing, setImporting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<FurnitureItem[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchFurnitureFromDB({ drafts: true })
      .then(found => { if (!cancelled) { setItems(found); setStatus("ready"); } })
      .catch(error => {
        console.error("Error fetching furniture:", error);
        if (!cancelled) setStatus("error");
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      deleting.forEach(({ id }) => batch.delete(doc(db, "furniture", id)));
      await batch.commit();
      const gone = new Set(deleting.map(({ id }) => id));
      setItems(list => list.filter(item => !gone.has(item.id)));
      setPicked(new Set());
      void logChange("furniture", `Deleted ${describe(deleting)}`);
      toast.success(`${describe(deleting)} ${deleting.length === 1 ? "was" : "were"} deleted`);
      setDeleting(null);
    } catch (error) {
      console.error("Error deleting furniture:", error);
      toast.error("The furniture wasn't deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  /** Shows pieces to everyone, or only to admins */
  const setHidden = async (list: FurnitureItem[], hidden: boolean) => {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      list.forEach(({ id }) => batch.update(doc(db, "furniture", id), { hidden }));
      await batch.commit();
      const changed = new Set(list.map(({ id }) => id));
      setItems(all => all.map(item => (changed.has(item.id) ? { ...item, hidden } : item)));
      setPicked(new Set());
      void logChange("furniture", hidden ? `Turned ${describe(list)} into ${list.length === 1 ? "a draft" : "drafts"}` : `Published ${describe(list)}`);
      toast.success(hidden ? "Only admins see it now" : "Everyone can see it now");
    } catch (error) {
      console.error("Error changing furniture:", error);
      toast.error("The change wasn't saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const duplicate = async (item: FurnitureItem) => {
    try {
      const { id: original, ...copied } = item;
      const copy = { ...copied, name: `${item.name} (copy)`.slice(0, 80), hidden: true };
      const added = await addDoc(collection(db, "furniture"), copy);
      setItems(list => [...list, { ...copy, id: added.id }]);
      setEditing({ ...copy, id: added.id });
      void logChange("furniture", `Copied ${item.name} (${original})`);
      toast.success("The copy is a draft until you show it to everyone");
    } catch (error) {
      console.error("Error copying furniture:", error);
      toast.error("The furniture wasn't copied. Please try again.");
    }
  };

  const wanted = search.trim().toLowerCase();
  const shown = items
    .filter(item => `${item.name} ${categoryLabel(item.type, content.categories)}`.toLowerCase().includes(wanted) && (!category || (category === DRAFTS ? item.hidden : item.type === category)))
    .sort((a, b) => a.name.localeCompare(b.name));

  const chosen = items.filter(({ id }) => picked.has(id));
  const pick = (id: string, on: boolean) => setPicked(before => { const next = new Set(before); if (on) next.add(id); else next.delete(id); return next; });

  return (
    <AdminShell
      title="Furniture"
      description={status === "ready" ? `${items.length} ${items.length === 1 ? "item" : "items"} in the catalogue.` : "The catalogue customers choose from."}
      action={<><Button size="lg" variant="outline" className="h-12" onClick={() => setImporting(true)}><Upload aria-hidden /> Import</Button><Button size="lg" className="h-12" onClick={() => setEditing("new")}><Plus aria-hidden /> Add furniture</Button></>}
    >
      {status === "loading" && <Spinner label="Loading furniture" />}
      {status === "error" && <Empty action={<Button variant="outline" onClick={() => { setStatus("loading"); setAttempt(n => n + 1); }}>Try again</Button>}>The furniture couldn&apos;t be loaded.</Empty>}
      {status === "ready" && items.length === 0 && <Empty>No furniture yet. Add the first item to fill the gallery.</Empty>}
      {status === "ready" && items.length > 0 && (
        <>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <input type="search" aria-label="Search furniture" placeholder="Search by name or category" value={search} onChange={e => setSearch(e.target.value)} className={`${fieldClass} min-w-0 flex-1 basis-64 sm:max-w-md`} />
              <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)} className={`${fieldClass} flex-1 basis-48 sm:max-w-64`}>
                <option value="">All categories</option>
                {items.some(({ hidden }) => hidden) && <option value={DRAFTS}>Drafts ({items.filter(({ hidden }) => hidden).length})</option>}
                {categoriesIn(items, content.categories).map(({ type, label, count }) => <option key={type} value={type}>{label} ({count})</option>)}
              </select>
            </div>
            <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={shown.length > 0 && shown.every(({ id }) => picked.has(id))} onChange={e => setPicked(e.target.checked ? new Set(shown.map(({ id }) => id)) : new Set())} className="size-5 accent-peach" /> Select all {shown.length}</label>
              {chosen.length > 0 && (
                <div role="group" aria-label={`${chosen.length} selected`} className="flex flex-wrap items-center gap-2">
                  <span role="status" className="mr-1 text-white/80">{chosen.length} selected</span>
                  <Button variant="outline" className="h-11" disabled={busy} onClick={() => setHidden(chosen, false)}>Show to everyone</Button>
                  <Button variant="outline" className="h-11" disabled={busy} onClick={() => setHidden(chosen, true)}>Turn into drafts</Button>
                  <Button variant="ghost" className="h-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" disabled={busy} onClick={() => setDeleting(chosen)}>Delete</Button>
                </div>
              )}
            </div>
          </div>
          {shown.length === 0 && <Empty>{wanted ? `Nothing matches “${search.trim()}”.` : "There is nothing in this category."}</Empty>}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map(item => (
              <li key={item.id} className="relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                <label className="absolute left-0 top-0 z-10 grid size-12 cursor-pointer place-items-center"><input type="checkbox" aria-label={`Select ${item.name}`} checked={picked.has(item.id)} onChange={e => pick(item.id, e.target.checked)} className="size-5 accent-peach" /></label>
                {item.imageUrl
                  ? <ImageWithFallback src={item.imageUrl} alt="" className="h-44 w-full object-contain p-3" />
                  : <div className="grid h-44 place-items-center bg-black/20 text-sm text-white/75">No photo</div>}
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex-1 text-sm text-white/80">
                    <h2 className="break-words text-lg text-white">{item.name}</h2>
                    <p>{categoryLabel(item.type, content.categories)} · {size(item.width, item.depth, item.height)}</p>
                    <p>{formatEstimate(estimatePiece(item, money), money)}</p>
                    {item.hidden && <p className="font-medium text-amber-300">Draft, only admins see it</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" className="h-11 flex-1" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}><Pencil aria-hidden /> Edit</Button>
                    <Button variant="outline" className="h-11 flex-1" aria-label={`Copy ${item.name}`} onClick={() => duplicate(item)}><Copy aria-hidden /> Copy</Button>
                    <Button variant="ghost" className="size-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Delete ${item.name}`} title="Delete" onClick={() => setDeleting([item])}><Trash2 aria-hidden /></Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <FurnitureForm
          item={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={saved => {
            setItems(list => [...list.filter(item => item.id !== saved.id), saved]);
            setEditing(null);
            void logChange("furniture", `${editing === "new" ? "Added" : "Changed"} ${saved.name}`);
            toast.success(`${saved.name} was saved`);
          }}
        />
      )}
      {importing && (
        <ImportFurniture categories={content.categories} onClose={() => setImporting(false)} onAdded={added => {
          setItems(list => [...list, ...added]);
          setImporting(false);
          setCategory(DRAFTS);
          void logChange("furniture", `Imported ${describe(added)}`);
          toast.success(`${describe(added)} ${added.length === 1 ? "was" : "were"} added as ${added.length === 1 ? "a draft" : "drafts"}`);
        }} />
      )}
      {deleting && (
        <Modal title={`Delete ${describe(deleting)}?`} description={`${deleting.length === 1 ? "It disappears" : "They disappear"} from the gallery and the design editor. Rooms that already use ${deleting.length === 1 ? "it keep their copy" : "them keep their copies"}. This can't be undone.`} onClose={() => setDeleting(null)} busy={busy}>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setDeleting(null)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" size="lg" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete"}</Button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}

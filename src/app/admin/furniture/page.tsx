"use client";

import { useEffect, useState } from "react";
import { deleteDoc, doc } from "firebase/firestore";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { FurnitureForm } from "@/components/admin/FurnitureForm";
import { Empty } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/notice";
import { categoryLabel } from "@/lib/catalog";
import type { FurnitureItem } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { fetchFurnitureFromDB } from "@/lib/furniture";
import { estimatePiece, formatEstimate } from "@/lib/estimate";
import { useSiteContent } from "@/lib/site-content-context";
import { useMoney } from "@/lib/use-money";

export default function AdminFurniturePage() {
  const { content } = useSiteContent();
  const money = useMoney();
  const [items, setItems] = useState<FurnitureItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<FurnitureItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<FurnitureItem | null>(null);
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
      await deleteDoc(doc(db, "furniture", deleting.id));
      setItems(list => list.filter(item => item.id !== deleting.id));
      toast.success(`${deleting.name} was deleted`);
      setDeleting(null);
    } catch (error) {
      console.error("Error deleting furniture:", error);
      toast.error("The furniture wasn't deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const wanted = search.trim().toLowerCase();
  const shown = items
    .filter(item => `${item.name} ${categoryLabel(item.type, content.categories)}`.toLowerCase().includes(wanted))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AdminShell
      title="Furniture"
      description={status === "ready" ? `${items.length} ${items.length === 1 ? "item" : "items"} in the catalogue.` : "The catalogue customers choose from."}
      action={<Button size="lg" className="h-12" onClick={() => setEditing("new")}><Plus aria-hidden /> Add furniture</Button>}
    >
      {status === "loading" && <Spinner label="Loading furniture" />}
      {status === "error" && <Empty action={<Button variant="outline" onClick={() => { setStatus("loading"); setAttempt(n => n + 1); }}>Try again</Button>}>The furniture couldn&apos;t be loaded.</Empty>}
      {status === "ready" && items.length === 0 && <Empty>No furniture yet. Add the first item to fill the gallery.</Empty>}
      {status === "ready" && items.length > 0 && (
        <>
          <input type="search" aria-label="Search furniture" placeholder="Search by name or category" value={search} onChange={e => setSearch(e.target.value)} className={`${fieldClass} max-w-md`} />
          {shown.length === 0 && <Empty>Nothing matches “{search}”.</Empty>}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map(item => (
              <li key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                {item.imageUrl
                  ? <ImageWithFallback src={item.imageUrl} alt="" className="h-44 w-full object-contain p-3" />
                  : <div className="grid h-44 place-items-center bg-black/20 text-sm text-white/75">No photo</div>}
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex-1 text-sm text-white/80">
                    <h2 className="break-words text-lg text-white">{item.name}</h2>
                    <p>{categoryLabel(item.type, content.categories)} · {item.width} × {item.depth} × {item.height} m</p>
                    <p>{formatEstimate(estimatePiece(item, money), money)}</p>
                    {item.hidden && <p className="font-medium text-amber-300">Draft, only admins see it</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" className="h-11 flex-1" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}><Pencil aria-hidden /> Edit</Button>
                    <Button variant="ghost" className="h-11 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}><Trash2 aria-hidden /> Delete</Button>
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
            toast.success(`${saved.name} was saved`);
          }}
        />
      )}
      {deleting && (
        <Modal title={`Delete ${deleting.name}?`} description="It disappears from the gallery and the design editor. Rooms that already use it keep their copy. This can't be undone." onClose={() => setDeleting(null)} busy={busy}>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" size="lg" onClick={() => setDeleting(null)} disabled={busy}>Cancel</Button>
            <Button variant="destructive" size="lg" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete"}</Button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}

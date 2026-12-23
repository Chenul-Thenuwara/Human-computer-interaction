"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { addDoc, collection, doc, updateDoc } from "firebase/firestore";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { categoryLabel, uploadProblem } from "@/lib/catalog";
import type { FurnitureItem } from "@/lib/design-context";
import { db } from "@/lib/firebase";
import { useSiteContent } from "@/lib/site-content-context";
import { uploadFile } from "@/lib/upload";
import { estimatePiece, formatEstimate } from "@/lib/estimate";
import { useMoney } from "@/lib/use-money";

type Kind = "image" | "glb";

function FilePicker({ label, kind, file, hasCurrent, onPick }: { label: string; kind: Kind; file: File | null; hasCurrent: boolean; onPick: (file: File) => void }) {
  return (
    <div className="space-y-2">
      <span className="block text-sm text-white/80">{label}</span>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/30 bg-black/20 px-4 py-2 hover:border-white/60 focus-within:ring-2 focus-within:ring-peach">
        <Upload className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 break-words text-sm">{file?.name ?? (hasCurrent ? "Keep the current file, or choose a new one" : "Choose a file")}</span>
        <span className="sr-only">{label}</span>
        <input type="file" accept={kind === "image" ? "image/*" : ".glb"} className="sr-only" onChange={e => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (picked) onPick(picked);
        }} />
      </label>
      <p className="text-xs text-white/75">{kind === "image" ? "Up to 5 MB." : "A .glb file, up to 20 MB."}</p>
    </div>
  );
}

/** Adds a new item, or edits the one it is given. */
export function FurnitureForm({ item, onSaved, onClose }: { item?: FurnitureItem; onSaved: (item: FurnitureItem) => void; onClose: () => void }) {
  const { content } = useSiteContent();
  const money = useMoney();
  const [form, setForm] = useState({
    name: item?.name ?? "", type: item?.type ?? "", estimate: String(item?.estimate ?? ""), description: item?.description ?? "",
    width: String(item?.width ?? ""), depth: String(item?.depth ?? ""), height: String(item?.height ?? ""),
    color: item?.color ?? "#808080", hidden: item?.hidden ?? false,
  });
  const [files, setFiles] = useState<Record<Kind, File | null>>({ image: null, glb: null });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const set = (changes: Partial<typeof form>) => { setTouched(true); setForm(current => ({ ...current, ...changes })); };
  const close = () => { if (!(touched || files.image || files.glb) || window.confirm("Close without saving this item?")) onClose(); };

  // Keep an item's category selectable even if an admin has removed it from the list
  const categories = form.type && !content.categories.some(category => category.id === form.type)
    ? [...content.categories, { id: form.type, label: categoryLabel(form.type, []) }]
    : content.categories;

  const size = { width: Number(form.width), depth: Number(form.depth), height: Number(form.height) };
  const typical = form.type && Object.values(size).every(Boolean) ? formatEstimate(estimatePiece({ type: form.type, ...size }, money), money) : "";

  const pick = (kind: Kind) => (file: File) => {
    const problem = uploadProblem(file, kind);
    setError(problem);
    if (!problem) setFiles(current => ({ ...current, [kind]: file }));
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!item && (!files.image || !files.glb)) return setError("Choose a photo and a 3D model.");
    setError(null);
    setSaving(true);
    try {
      const [imageUrl, modelUrl] = await Promise.all([
        files.image ? uploadFile(files.image, "furniture/images") : item?.imageUrl ?? "",
        files.glb ? uploadFile(files.glb, "furniture/models") : item?.modelUrl ?? "",
      ]);
      const data = {
        name: form.name.trim(), type: form.type, estimate: Number(form.estimate) || 0, description: form.description.trim(),
        width: Number(form.width), depth: Number(form.depth), height: Number(form.height),
        color: form.color, hidden: form.hidden, imageUrl, modelUrl,
      };
      if (item) {
        await updateDoc(doc(db, "furniture", item.id), data);
        onSaved({ ...item, ...data });
      } else {
        const created = await addDoc(collection(db, "furniture"), data);
        onSaved({ id: created.id, ...data });
      }
    } catch (problem) {
      console.error("Error saving furniture:", problem);
      setError("The furniture wasn't saved. Please try again.");
      setSaving(false);
    }
  };

  return (
    <Modal title={item ? `Edit ${item.name}` : "Add furniture"} onClose={close} busy={saving} className="max-w-3xl">
      <form onSubmit={save} className="mt-6 space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name"><input required maxLength={80} value={form.name} onChange={e => set({ name: e.target.value })} className={fieldClass} /></Field>
          <div className="space-y-2">
            <Field label="Category">
              <select required value={form.type} onChange={e => set({ type: e.target.value })} className={fieldClass}>
                <option value="" disabled>Choose a category</option>
                {categories.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </Field>
            {content.categories.length === 0 && (
              <p className="text-sm text-amber-200">There are no categories yet. <Link href="/admin/content" className="underline underline-offset-4">Add them in Site content</Link></p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            {(["width", "depth", "height"] as const).map(side => (
              <Field key={side} label={`${side[0].toUpperCase()}${side.slice(1)} (m)`}>
                <input type="number" required min={0.01} max={10} step={0.01} value={form[side]} onChange={e => set({ [side]: e.target.value })} className={fieldClass} />
              </Field>
            ))}
          </div>
          <Field label="Estimated price (optional)" hint={`In ${money.currency}. Empty uses a typical price${typical ? `: ${typical.toLowerCase()}` : ""}.`}>
            <input type="number" min={0} step="any" value={form.estimate} onChange={e => set({ estimate: e.target.value })} className={fieldClass} />
          </Field>
          <Field label="Who can see it">
            <select value={String(form.hidden)} onChange={e => set({ hidden: e.target.value === "true" })} className={fieldClass}>
              <option value="false">Everyone</option>
              <option value="true">Only admins (draft)</option>
            </select>
          </Field>
          <Field label="Description" className="sm:col-span-2"><textarea rows={2} maxLength={200} value={form.description} onChange={e => set({ description: e.target.value })} className={fieldClass} /></Field>
          <Field label="Colour" className="sm:col-span-2"><input type="color" value={form.color} onChange={e => set({ color: e.target.value })} className="h-12 w-full cursor-pointer rounded-xl border border-white/20 bg-black/20 p-1" /></Field>
          <FilePicker label="Photo" kind="image" file={files.image} hasCurrent={!!item?.imageUrl} onPick={pick("image")} />
          <FilePicker label="3D model" kind="glb" file={files.glb} hasCurrent={!!item?.modelUrl} onPick={pick("glb")} />
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" size="lg" className="h-12" onClick={close} disabled={saving}>Cancel</Button>
          <Button type="submit" size="lg" className="h-12" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Modal>
  );
}

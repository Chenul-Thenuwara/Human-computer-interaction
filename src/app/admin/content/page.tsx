"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Eye, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { ImageField } from "@/components/admin/ImageField";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import {
  changedParts, contentProblem, IMAGE_SLOTS, PREVIEW_KEY, saveSiteContent, STARTER_CONTENT, withCategoryIds,
  type ImageSlot, type SiteContent, type Swatch,
} from "@/lib/site-content";
import { logChange } from "@/lib/admin-log";
import { TYPICAL_BUILDING } from "@/lib/estimate";
import { useSiteContent } from "@/lib/site-content-context";

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-5 rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div>
        <h2 className="text-xl">{title}</h2>
        <p className="mt-1 text-sm text-white/75">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** An editable list where rows can be added and removed. */
function Rows<T>({ items, blank, noun, onChange, name, children }: {
  items: T[];
  blank: T;
  noun: string;
  /** Works on the latest list, so a slow photo upload can't undo later edits */
  onChange: (change: (items: T[]) => T[]) => void;
  name: (item: T) => string;
  children: (item: T, update: (changes: Partial<T>) => void) => ReactNode;
}) {
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-sm text-white/70">None yet.</p>}
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              {children(item, changes => onChange(rows => rows.map((row, i) => (i === index ? { ...row, ...changes } : row))))}
            </div>
            <button
              type="button"
              aria-label={`Remove ${noun} ${name(item) || index + 1}`}
              onClick={() => onChange(rows => rows.filter((_, i) => i !== index))}
              className="grid size-12 shrink-0 place-items-center rounded-xl text-red-300 hover:bg-red-500/10"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" onClick={() => onChange(rows => [...rows, blank])}>
        <Plus aria-hidden /> Add {noun}
      </Button>
    </div>
  );
}

function SwatchRows({ title, items, onChange }: { title: string; items: Swatch[]; onChange: (change: (items: Swatch[]) => Swatch[]) => void }) {
  return (
    <div className="space-y-3">
      <h3 className="text-base">{title}</h3>
      <Rows items={items} blank={{ name: "", color: "#808080" }} noun="colour" onChange={onChange} name={swatch => swatch.name}>
        {(swatch, update) => (
          <div className="flex gap-2">
            <input
              type="color"
              aria-label={`${swatch.name || "New colour"} shade`}
              value={/^#[0-9a-f]{6}$/i.test(swatch.color) ? swatch.color : "#808080"}
              onChange={e => update({ color: e.target.value })}
              className="h-12 w-14 shrink-0 cursor-pointer rounded-xl border border-white/20 bg-black/20 p-1"
            />
            <input aria-label="Colour name" placeholder="Name" value={swatch.name} onChange={e => update({ name: e.target.value })} className={fieldClass} />
          </div>
        )}
      </Rows>
    </div>
  );
}

function ContentForm({ initial, onSaved }: { initial: SiteContent; onSaved: (content: SiteContent) => void }) {
  const [content, setContent] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = content !== initial;
  const set = (changes: Partial<SiteContent>) => setContent(current => ({ ...current, ...changes }));
  const needsStarter = !content.categories.length || !content.furnitureColors.length || !content.wallColors.length || !content.floorColors.length;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const addStarter = () => {
    set({
      categories: content.categories.length ? content.categories : STARTER_CONTENT.categories,
      furnitureColors: content.furnitureColors.length ? content.furnitureColors : STARTER_CONTENT.furnitureColors,
      wallColors: content.wallColors.length ? content.wallColors : STARTER_CONTENT.wallColors,
      floorColors: content.floorColors.length ? content.floorColors : STARTER_CONTENT.floorColors,
    });
    toast.info("Starter lists added. Check them, then save.");
  };

  /** Opens the site in another tab as it would look. Only this browser sees it. */
  const preview = () => {
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...content, categories: withCategoryIds(content.categories) }));
      window.open("/?preview=1", "_blank", "noopener");
    } catch (error) {
      console.error("Error opening the preview:", error);
      toast.error("The preview couldn't be opened.");
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = contentProblem(content);
    if (problem) return void toast.error(problem);
    setSaving(true);
    try {
      const saved = await saveSiteContent(content);
      void logChange("content", `Changed ${changedParts(initial, saved)}`, JSON.stringify(initial));
      onSaved(saved);
      toast.success("Saved. Visitors see the changes now.");
    } catch (error) {
      console.error("Error saving site content:", error);
      toast.error("Your changes weren't saved. Please try again.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6 pb-24" noValidate>
      {needsStarter && (
        <div className="flex flex-col gap-3 rounded-2xl border border-peach/40 bg-peach/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p>Some category or colour lists are empty. You can start from a ready-made set and edit it.</p>
          <Button type="button" onClick={addStarter} className="shrink-0">Add starter lists</Button>
        </div>
      )}

      <Section title="Cost estimates" description="The app gives rough costs for furniture and whole homes, from typical prices. Nothing is sold here.">
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Currency" hint="For example LKR. Leave it empty to show US dollars.">
            <input value={content.currency} onChange={e => set({ currency: e.target.value })} className={fieldClass} maxLength={8} />
          </Field>
          <Field label="One US dollar is worth" hint="Typical prices are kept in dollars and turned into your currency.">
            <input type="number" min={0} step="any" value={content.estimates.rate || ""} onChange={e => set({ estimates: { ...content.estimates, rate: Number(e.target.value) } })} className={fieldClass} />
          </Field>
          <Field label="Building one square metre costs" hint={`In your currency. Empty uses about ${Math.round(TYPICAL_BUILDING * (content.estimates.rate || 1)).toLocaleString("en-US")}.`}>
            <input type="number" min={0} step="any" value={content.estimates.building || ""} onChange={e => set({ estimates: { ...content.estimates, building: Number(e.target.value) } })} className={fieldClass} />
          </Field>
        </div>
      </Section>

      <Section title="Furniture categories" description="Shown in this order. Furniture keeps its category if you rename it.">
        <Rows items={content.categories} blank={{ id: "", label: "" }} noun="category" onChange={change => setContent(c => ({ ...c, categories: change(c.categories) }))} name={category => category.label}>
          {(category, update) => (
            <input aria-label="Category name" placeholder="Category name" value={category.label} onChange={e => update({ label: e.target.value })} className={fieldClass} />
          )}
        </Rows>
      </Section>

      <Section title="Colours" description="The ready-made colours in the design editor. People can still pick any other colour.">
        <div className="grid gap-8 lg:grid-cols-3">
          <SwatchRows title="Furniture" items={content.furnitureColors} onChange={change => setContent(c => ({ ...c, furnitureColors: change(c.furnitureColors) }))} />
          <SwatchRows title="Walls" items={content.wallColors} onChange={change => setContent(c => ({ ...c, wallColors: change(c.wallColors) }))} />
          <SwatchRows title="Floors" items={content.floorColors} onChange={change => setContent(c => ({ ...c, floorColors: change(c.floorColors) }))} />
        </div>
      </Section>

      <Section title="Home page headline" description="Leave empty to use “Design and walk through your home”.">
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="First line"><input value={content.headline.first} onChange={e => set({ headline: { ...content.headline, first: e.target.value } })} className={fieldClass} maxLength={20} /></Field>
          <Field label="Handwritten line"><input value={content.headline.accent} onChange={e => set({ headline: { ...content.headline, accent: e.target.value } })} className={fieldClass} maxLength={24} /></Field>
          <Field label="Last line"><input value={content.headline.last} onChange={e => set({ headline: { ...content.headline, last: e.target.value } })} className={fieldClass} maxLength={20} /></Field>
        </div>
      </Section>

      <Section title="Photos" description="Up to 5 MB each. Empty photos are left out of the page.">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(IMAGE_SLOTS) as ImageSlot[]).map(slot => (
            <ImageField key={slot} label={IMAGE_SLOTS[slot]} value={content.images[slot]} onChange={url => setContent(current => ({ ...current, images: { ...current.images, [slot]: url } }))} />
          ))}
        </div>
      </Section>

      <Section title="Design service" description="Shown on the Design service page.">
        <Field label="What a designer costs" hint="Empty tells customers to agree on it with their designer.">
          <textarea rows={3} maxLength={600} value={content.serviceNote} onChange={e => set({ serviceNote: e.target.value })} className={fieldClass} />
        </Field>
      </Section>

      <Section title="Contact details" description="Shown on the Contact page. Empty details are hidden.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Place name"><input value={content.contact.name} onChange={e => set({ contact: { ...content.contact, name: e.target.value } })} className={fieldClass} /></Field>
          <Field label="Phone"><input type="tel" value={content.contact.phone} onChange={e => set({ contact: { ...content.contact, phone: e.target.value } })} className={fieldClass} /></Field>
          <Field label="Email"><input type="email" value={content.contact.email} onChange={e => set({ contact: { ...content.contact, email: e.target.value } })} className={fieldClass} /></Field>
          <Field label="Address"><textarea rows={2} value={content.contact.address} onChange={e => set({ contact: { ...content.contact, address: e.target.value } })} className={fieldClass} /></Field>
        </div>
      </Section>

      <Section title="About page" description="Sections with nothing in them are hidden.">
        <Field label="Year founded" className="max-w-xs"><input inputMode="numeric" maxLength={4} value={content.founded} onChange={e => set({ founded: e.target.value })} className={fieldClass} /></Field>
        <h3 className="text-base">Key numbers</h3>
        <Rows items={content.stats} blank={{ value: "", label: "" }} noun="number" onChange={change => setContent(c => ({ ...c, stats: change(c.stats) }))} name={stat => stat.label}>
          {(stat, update) => (
            <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
              <input aria-label="Number" placeholder="Number" value={stat.value} onChange={e => update({ value: e.target.value })} className={fieldClass} />
              <input aria-label="What it counts" placeholder="What it counts" value={stat.label} onChange={e => update({ label: e.target.value })} className={fieldClass} />
            </div>
          )}
        </Rows>
        <h3 className="text-base">Values</h3>
        <Rows items={content.values} blank={{ title: "", text: "" }} noun="value" onChange={change => setContent(c => ({ ...c, values: change(c.values) }))} name={value => value.title}>
          {(value, update) => (
            <div className="grid gap-2 sm:grid-cols-[14rem_1fr]">
              <input aria-label="Value title" placeholder="Title" value={value.title} onChange={e => update({ title: e.target.value })} className={fieldClass} />
              <input aria-label="Value description" placeholder="Description" value={value.text} onChange={e => update({ text: e.target.value })} className={fieldClass} />
            </div>
          )}
        </Rows>
        <h3 className="text-base">Team</h3>
        <Rows items={content.team} blank={{ name: "", role: "", bio: "", image: "" }} noun="team member" onChange={change => setContent(c => ({ ...c, team: change(c.team) }))} name={member => member.name}>
          {(member, update) => (
            <div className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-2">
              <input aria-label="Name" placeholder="Name" value={member.name} onChange={e => update({ name: e.target.value })} className={fieldClass} />
              <input aria-label="Role" placeholder="Role" value={member.role} onChange={e => update({ role: e.target.value })} className={fieldClass} />
              <textarea aria-label="About them" placeholder="About them" rows={3} value={member.bio} onChange={e => update({ bio: e.target.value })} className={fieldClass} />
              <ImageField label="Photo" value={member.image} onChange={url => update({ image: url })} />
            </div>
          )}
        </Rows>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-forest px-4 py-3 md:left-64 md:px-8 lg:px-12">
        <div className="mx-auto flex max-w-7xl items-center justify-end gap-4">
          <p role="status" className="mr-auto text-sm text-white/75 sm:mr-0">{dirty ? "Unsaved changes" : "All changes saved"}</p>
          <Button type="button" variant="outline" size="lg" onClick={preview}><Eye aria-hidden /> Preview</Button>
          <Button type="submit" size="lg" disabled={!dirty || saving}><Save aria-hidden /> {saving ? "Saving…" : "Save"}</Button>
        </div>
      </div>
    </form>
  );
}

export default function AdminContentPage() {
  const { content, status, setContent, reload, preview } = useSiteContent();
  const [version, setVersion] = useState(0);

  return (
    <AdminShell title="Site content" description="Estimates, categories, colours, photos and page text.">
      {status === "loading" && <p role="status" className="py-16 text-center text-white/75">Loading…</p>}
      {status === "error" && (
        <div role="alert" className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
          <p>The site content couldn&apos;t be loaded. Editing is off so nothing gets overwritten.</p>
          <Button variant="outline" onClick={reload}>Try again</Button>
        </div>
      )}
      {status === "ready" && preview && <p className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">This tab shows a preview. Go on editing in the other tab.</p>}
      {status === "ready" && !preview && (
        <ContentForm key={version} initial={content} onSaved={saved => { setContent(saved); setVersion(v => v + 1); }} />
      )}
    </AdminShell>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { Mail, MapPin, Phone } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useSiteContent } from "@/lib/site-content-context";

const BLANK = { name: "", email: "", subject: "", message: "" };

export default function ContactPage() {
  const { content } = useSiteContent();
  const { contact, images } = content;
  const [form, setForm] = useState(BLANK);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const set = (changes: Partial<typeof BLANK>) => setForm(current => ({ ...current, ...changes }));

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    setSending(true);
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (response.ok) {
        setForm(BLANK);
        setResult({ tone: "success", text: "Your message was sent. We'll reply by email." });
      } else {
        const data = await response.json().catch(() => null);
        setResult({ tone: "error", text: data?.error || "Your message couldn't be sent. Please try again." });
      }
    } catch (error) {
      console.error("Error sending the message:", error);
      setResult({ tone: "error", text: "Your message couldn't be sent. Check your connection and try again." });
    } finally {
      setSending(false);
    }
  };

  const hasDetails = !!(contact.name || contact.address || contact.phone || contact.email);
  const hasSide = hasDetails || !!images.contact;

  return (
    <div className="min-h-dvh text-white">
      <SiteHeader />
      <main className={`mx-auto grid gap-12 px-6 py-10 md:py-16 ${hasSide ? "max-w-6xl lg:grid-cols-2" : "max-w-2xl"}`}>
        <div>
          <h1 className="text-5xl md:text-6xl">Contact us</h1>
          <p className="mt-3 text-lg text-white/80">Ask us anything about your room or our furniture.</p>
          <form onSubmit={send} className="mt-8 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Your name"><input required maxLength={100} autoComplete="name" value={form.name} onChange={e => set({ name: e.target.value })} className={fieldClass} /></Field>
              <Field label="Email"><input type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={e => set({ email: e.target.value })} className={fieldClass} /></Field>
            </div>
            <Field label="Subject (optional)"><input maxLength={200} value={form.subject} onChange={e => set({ subject: e.target.value })} className={fieldClass} /></Field>
            <Field label="Message"><textarea required rows={6} maxLength={5000} value={form.message} onChange={e => set({ message: e.target.value })} className={fieldClass} /></Field>
            {result && <Notice tone={result.tone}>{result.text}</Notice>}
            <Button type="submit" disabled={sending} className="h-12 rounded-full px-8 text-base">{sending ? "Sending…" : "Send message"}</Button>
          </form>
        </div>
        {hasSide && (
          <div className="space-y-6">
            {images.contact && (
              <div className="relative h-72 overflow-hidden rounded-3xl lg:h-96"><Image src={images.contact} alt="" fill sizes="(max-width: 1024px) 100vw, 36rem" className="object-cover" /></div>
            )}
            {hasDetails && (
              <address className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 text-lg not-italic">
                {(contact.name || contact.address) && (
                  <p className="flex gap-3"><MapPin className="mt-1 size-5 shrink-0 text-[#f3b5a1]" aria-hidden /><span className="whitespace-pre-line">{[contact.name, contact.address].filter(Boolean).join("\n")}</span></p>
                )}
                {contact.phone && <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`} className="flex items-center gap-3 hover:text-[#f3b5a1]"><Phone className="size-5 shrink-0 text-[#f3b5a1]" aria-hidden />{contact.phone}</a>}
                {contact.email && <a href={`mailto:${contact.email}`} className="flex items-center gap-3 break-all hover:text-[#f3b5a1]"><Mail className="size-5 shrink-0 text-[#f3b5a1]" aria-hidden />{contact.email}</a>}
              </address>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

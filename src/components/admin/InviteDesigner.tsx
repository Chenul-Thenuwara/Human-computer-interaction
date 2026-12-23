"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { callServer, failureText } from "@/lib/admin-api";

/** Makes a link that turns one account into a designer. */
export function InviteDesigner({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ link: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const invite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setMade(await callServer("/api/admin/invites", "POST", { email: email.trim() }));
    } catch (problem) {
      console.error("Error inviting a designer:", problem);
      setError(failureText(problem, "The invitation couldn't be made. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(made!.link); setCopied(true); } catch { toast.error("The link couldn't be copied. Select it and copy it yourself."); }
  };
  if (made) return (
    <Modal title="The invitation is ready" description={made.emailed ? `An email is on its way to ${email.trim()}. You can also send the link yourself.` : "Send this link to the designer yourself."} onClose={onClose}>
      <div className="mt-6 space-y-5">
        <Field label="Link" hint="It works once, for 7 days. You won't see it again after closing this window."><input readOnly value={made.link} onFocus={e => e.target.select()} className={fieldClass} /></Field>
        <div className="flex justify-end gap-3"><Button variant="ghost" size="lg" onClick={onClose}>Close</Button><Button size="lg" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy the link"}</Button></div>
      </div>
    </Modal>
  );
  return (
    <Modal title="Invite a designer" description="They get a link to create an account, or to use the one they have, and receive requests from then on." onClose={onClose} busy={busy}>
      <form onSubmit={invite} className="mt-6 space-y-5">
        <Field label="Email (optional)" hint="With an address, only that person can use the link."><input type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className={fieldClass} /></Field>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-3"><Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" size="lg" disabled={busy}>{busy ? "Making the link…" : "Make an invitation"}</Button></div>
      </form>
    </Modal>
  );
}

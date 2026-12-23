"use client";

import { useEffect, useState, type FormEvent } from "react";
import { EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { UnitChoice } from "@/components/design/UnitChoice";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { useAuth } from "@/lib/auth-context";
import { authErrorText } from "@/lib/auth-errors";
import { MAX_INTRO, MAX_STYLES, parseStyles, saveDesignerProfile, toDesigner } from "@/lib/designers";
import { db } from "@/lib/firebase";
import { useUserSettings } from "@/lib/user-settings";

export const cardClass = "space-y-5 rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6";

export function PreferencesForm() {
  const { settings, update } = useUserSettings();
  return (
    <section className={cardClass}>
      <h2 className="text-xl">Preferences</h2>
      <div className="space-y-2"><p className="text-sm text-white/80">Show sizes in</p><UnitChoice /></div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" checked={settings.emails} onChange={e => update({ emails: e.target.checked })} className="mt-1 size-5 shrink-0 accent-peach" />
        <span>Email me about my requests<span className="block text-sm text-white/75">For example when a design is ready or somebody writes to you.</span></span>
      </label>
    </section>
  );
}

/** What customers see when they choose a designer. */
export function IntroductionForm({ user }: { user: User }) {
  const [intro, setIntro] = useState("");
  const [styles, setStyles] = useState("");
  const [available, setAvailable] = useState(true);
  const [state, setState] = useState<"loading" | "ready" | "saving">("loading");
  const [result, setResult] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    getDoc(doc(db, "designer_profiles", user.uid)).then(found => {
      if (!active) return;
      const profile = toDesigner(user.uid, found.data());
      setIntro(profile.intro);
      setStyles(profile.styles.join(", "));
      setAvailable(profile.available);
      setState("ready");
    }).catch(error => {
      console.error("Error loading your introduction:", error);
      if (active) { setState("ready"); setResult({ tone: "error", text: "Your introduction couldn't be loaded. Refresh the page before you change it." }); }
    });
    return () => { active = false; };
  }, [user.uid]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setState("saving");
    setResult(null);
    try {
      await saveDesignerProfile(user.uid, { name: user.displayName || user.email?.split("@")[0] || "Designer", photoURL: user.photoURL ?? undefined, intro, styles: parseStyles(styles), available });
      setStyles(parseStyles(styles).join(", "));
      setResult({ tone: "success", text: "Your introduction was saved. Customers see it when they choose a designer." });
    } catch (error) {
      console.error("Error saving your introduction:", error);
      setResult({ tone: "error", text: "Your introduction wasn't saved. Please try again." });
    } finally {
      setState("ready");
    }
  };

  return (
    <form onSubmit={save} className={cardClass}>
      <div>
        <h2 className="text-xl">Your introduction</h2>
        <p className="mt-1 text-sm text-white/80">Everyone can see it, with your name, your photo and the designs you shared in the gallery.</p>
      </div>
      <Field label="About you"><textarea rows={5} maxLength={MAX_INTRO} value={intro} onChange={e => setIntro(e.target.value)} disabled={state === "loading"} placeholder="What you like to design, and how you work." className={fieldClass} /></Field>
      <Field label="Your styles" hint={`Up to ${MAX_STYLES}, with commas between them.`}><input maxLength={200} value={styles} onChange={e => setStyles(e.target.value)} disabled={state === "loading"} placeholder="Modern, coastal" className={fieldClass} /></Field>
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" checked={available} onChange={e => setAvailable(e.target.checked)} disabled={state === "loading"} className="mt-1 size-5 shrink-0 accent-peach" />
        <span>I take new requests<span className="block text-sm text-white/75">Turn this off when you are busy or away. Requests you already have stay.</span></span>
      </label>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <Button type="submit" size="lg" disabled={state !== "ready"}>{state === "saving" ? "Saving…" : "Save introduction"}</Button>
    </form>
  );
}

/** Deletes the account, after making sure that it's really them. */
export function DeleteAccount({ user, googleOnly }: { user: User; googleOnly: boolean }) {
  const { logout, isDesigner } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (googleOnly ? reauthenticateWithPopup(user, new GoogleAuthProvider()) : reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password)));
      const response = await fetch("/api/account", { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken(true)}` } });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "Your account wasn't deleted. Please try again.");
      await logout();
    } catch (problem) {
      console.error("Error deleting the account:", problem);
      const code = (problem as { code?: string }).code;
      setError(code === "auth/invalid-credential" || code === "auth/wrong-password" ? "That password is wrong." : code ? authErrorText(problem, "Your account wasn't deleted. Please try again.") : (problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <section className={cardClass}>
      <h2 className="text-xl">Delete my account</h2>
      <p className="text-white/80">Removes your profile, your designs and your requests for good.{isDesigner && " Designs you finished for customers are handed to them."}</p>
      <Button variant="outline" size="lg" onClick={() => setOpen(true)}>Delete my account</Button>
      {open && (
        <Modal title="Delete your account?" description="Your profile, designs, requests and shared links are deleted straight away. This can't be undone, and nobody can bring them back." onClose={() => setOpen(false)} busy={busy}>
          <form onSubmit={remove} className="mt-5 space-y-5">
            {googleOnly ? <p>You&apos;ll be asked to sign in with Google once more, to make sure it&apos;s you.</p>
              : <Field label="Your password"><input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className={fieldClass} /></Field>}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="ghost" size="lg" onClick={() => setOpen(false)} disabled={busy}>Keep my account</Button>
              <Button type="submit" variant="destructive" size="lg" disabled={busy}>{busy ? "Deleting…" : "Delete for good"}</Button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, updateProfile, type User } from "firebase/auth";
import { doc, setDoc, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authErrorText } from "@/lib/auth-errors";
import { uploadProblem } from "@/lib/catalog";
import { useAuth } from "@/lib/auth-context";
import { db, storage } from "@/lib/firebase";
import { cardClass, DeleteAccount, IntroductionForm, PreferencesForm } from "./Preferences";

type Result = { tone: "error" | "success"; text: string } | null;

function ProfileForm({ user }: { user: User }) {
  const { isDesigner } = useAuth();
  const [name, setName] = useState(user.displayName ?? "");
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const picture = photo?.preview ?? user.photoURL;

  const choosePhoto = (file: File | undefined) => {
    if (!file) return;
    const problem = uploadProblem(file, "image");
    if (problem) return setResult({ tone: "error", text: problem });
    if (photo) URL.revokeObjectURL(photo.preview);
    setResult(null);
    setPhoto({ file, preview: URL.createObjectURL(file) });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    setSaving(true);
    try {
      let photoURL = user.photoURL;
      if (photo) {
        // Storage rules expect the file name to start with the owner's ID
        const target = ref(storage, `profile-photos/${user.uid}_${Date.now()}_${photo.file.name}`);
        await uploadBytes(target, photo.file);
        photoURL = await getDownloadURL(target);
      }
      const displayName = name.trim() || null;
      await updateProfile(user, { displayName, photoURL });
      await updateDoc(doc(db, "users", user.uid), { displayName, photoURL });
      // Customers see the same name and photo
      if (isDesigner) await setDoc(doc(db, "designer_profiles", user.uid), { name: displayName ?? user.email?.split("@")[0] ?? "Designer", photoURL: photoURL ?? null }, { merge: true }).catch(error => console.warn("Your public page still has the old name and photo:", error));
      setPhoto(null);
      setResult({ tone: "success", text: "Your profile was saved." });
    } catch (error) {
      console.error("Profile update error:", error);
      setResult({ tone: "error", text: authErrorText(error, "Your profile wasn't saved. Please try again.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={cardClass}>
      <h2 className="text-xl">Profile</h2>
      <div className="flex items-center gap-4">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture} alt="Your profile photo" className="size-16 rounded-full object-cover" />
        ) : (
          <div className="grid size-16 place-items-center rounded-full bg-white/10 text-2xl" aria-hidden>{(name || user.email || "?")[0].toUpperCase()}</div>
        )}
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-white/20 px-4 text-sm hover:bg-white/10 focus-within:ring-2 focus-within:ring-peach">
          Choose a photo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" onChange={e => { choosePhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      <Field label="Name" hint="Shown instead of your email address.">
        <input autoComplete="name" maxLength={60} value={name} onChange={e => setName(e.target.value)} className={fieldClass} />
      </Field>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <Button type="submit" size="lg" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>
    </form>
  );
}

function PasswordForm({ user }: { user: User }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== confirmation) return setResult({ tone: "error", text: "The two new passwords don't match." });
    setResult(null);
    setSaving(true);
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, current));
      await updatePassword(user, next);
      setCurrent("");
      setNext("");
      setConfirmation("");
      setResult({ tone: "success", text: "Your password was changed." });
    } catch (error) {
      console.error("Password update error:", error);
      const code = (error as { code?: string }).code;
      const wrong = code === "auth/invalid-credential" || code === "auth/wrong-password";
      setResult({ tone: "error", text: wrong ? "Your current password is wrong." : authErrorText(error, "Your password wasn't changed. Please try again.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={cardClass}>
      <h2 className="text-xl">Password</h2>
      <input type="hidden" autoComplete="username" value={user.email ?? ""} readOnly />
      <Field label="Current password"><input type="password" autoComplete="current-password" required value={current} onChange={e => setCurrent(e.target.value)} className={fieldClass} /></Field>
      <Field label="New password" hint="At least 6 characters."><input type="password" autoComplete="new-password" required minLength={6} value={next} onChange={e => setNext(e.target.value)} className={fieldClass} /></Field>
      <Field label="New password again"><input type="password" autoComplete="new-password" required value={confirmation} onChange={e => setConfirmation(e.target.value)} className={fieldClass} /></Field>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <Button type="submit" size="lg" disabled={saving}>{saving ? "Saving…" : "Change password"}</Button>
    </form>
  );
}

export function AccountSettings({ user }: { user: User }) {
  const { isDesigner, isAdmin } = useAuth();
  const googleOnly = user.providerData?.length > 0 && !user.providerData.some(provider => provider.providerId === "password");
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <ProfileForm user={user} />
        {isDesigner && <IntroductionForm user={user} />}
        {!isAdmin && !isDesigner && <PreferencesForm />}
      </div>
      <div className="space-y-6">
        {googleOnly ? (
          <section className={cardClass}>
            <h2 className="text-xl">Password</h2>
            <p className="text-white/80">You sign in with Google, so your password is managed in your Google account.</p>
          </section>
        ) : <PasswordForm user={user} />}
        {isDesigner && !isAdmin && <PreferencesForm />}
        {!isAdmin && <DeleteAccount user={user} googleOnly={googleOnly} />}
      </div>
    </div>
  );
}

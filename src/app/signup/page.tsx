"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthLink } from "@/components/auth/AuthLink";
import { AuthShell, GoogleButton } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { pageAfterSignIn } from "@/lib/after-sign-in";
import { useAuth } from "@/lib/auth-context";
import { authErrorText } from "@/lib/auth-errors";
import { createUserProfile, nameAccount, signInWithGoogle, signUp } from "@/lib/firebase";

export default function SignUpPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user && !busy) router.replace(pageAfterSignIn(window.location.search) ?? "/dashboard");
  }, [user, loading, busy, router]);

  const create = async (start: () => ReturnType<typeof signUp>) => {
    setError(null);
    setBusy(true);
    try {
      const { user: account } = await start();
      if (account.displayName || !name.trim()) await createUserProfile(account.uid, account.email ?? email, account.displayName ?? undefined);
      else await nameAccount(account, name.trim());
      localStorage.setItem("loginTime", Date.now().toString());
      router.replace(pageAfterSignIn(window.location.search) ?? "/dashboard");
    } catch (problem) {
      console.error("Sign-up failed:", problem);
      setError(authErrorText(problem, "Your account couldn't be created. Please try again."));
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirmation) return setError("The two passwords don't match.");
    void create(() => signUp(email.trim(), password));
  };

  return (
    <AuthShell title="Create an account" subtitle="Design rooms and see them in 3D.">
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Your name">
          <input autoComplete="name" required maxLength={80} value={name} onChange={e => setName(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Email">
          <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Password" hint="At least 6 characters.">
          <input type="password" autoComplete="new-password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Password again">
          <input type="password" autoComplete="new-password" required value={confirmation} onChange={e => setConfirmation(e.target.value)} className={fieldClass} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl text-base">{busy ? "Creating your account…" : "Create account"}</Button>
        <GoogleButton onClick={() => void create(signInWithGoogle)} disabled={busy} />
        <p className="text-center text-sm text-white/80">
          Already have an account? <AuthLink href="/login">Sign in</AuthLink>
        </p>
      </form>
    </AuthShell>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { pageAfterSignIn } from "@/lib/after-sign-in";
import { useAuth } from "@/lib/auth-context";
import { authErrorText } from "@/lib/auth-errors";
import { createUserProfile, getUserRole, signIn, signInWithGoogle, signOut } from "@/lib/firebase";
import { AuthLink } from "./AuthLink";
import { AuthShell, GoogleButton } from "./AuthShell";

const homeFor = (role: string | null) => (role === "admin" ? "/admin/dashboard" : "/dashboard");

interface SignInFormProps {
  title: string;
  subtitle: string;
  /** Only lets this role in, and turns everyone else away */
  only?: "admin" | "designer";
}

export function SignInForm({ title, subtitle, only }: SignInFormProps) {
  const router = useRouter();
  const { user, loading, isAdmin, isDesigner } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const role = isAdmin ? "admin" : isDesigner ? "designer" : "user";
  useEffect(() => {
    if (!loading && user && !busy && !error && (!only || only === role)) router.replace(pageAfterSignIn(window.location.search) ?? homeFor(role));
  }, [user, loading, busy, error, only, role, router]);

  const enter = async (start: () => ReturnType<typeof signIn>) => {
    setError(null);
    setBusy(true);
    try {
      const { user: account } = await start();
      let accountRole = await getUserRole(account.uid);
      if (only && accountRole !== only) {
        await signOut();
        localStorage.removeItem("loginTime");
        setError(`This page is for ${only}s only. Use the main sign-in page instead.`);
        setBusy(false);
        return;
      }
      if (accountRole === null) {
        await createUserProfile(account.uid, account.email ?? "", account.displayName ?? undefined);
        accountRole = "user";
      }
      localStorage.setItem("loginTime", Date.now().toString());
      router.replace(pageAfterSignIn(window.location.search) ?? homeFor(accountRole));
    } catch (problem) {
      console.error("Sign-in failed:", problem);
      setError(authErrorText(problem, "Signing in didn't work. Please try again."));
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void enter(() => signIn(email.trim(), password));
  };

  return (
    <AuthShell title={title} subtitle={subtitle}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email">
          <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Password">
          <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className={fieldClass} />
        </Field>
        {!only && <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm text-[#f3b5a1] underline underline-offset-4">Forgot your password?</Link>}
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl text-base">{busy ? "Signing in…" : "Sign in"}</Button>
        {!only && (
          <>
            <GoogleButton onClick={() => void enter(signInWithGoogle)} disabled={busy} />
            <p className="text-center text-sm text-white/80">
              New to Prism? <AuthLink href="/signup">Create an account</AuthLink>
            </p>
          </>
        )}
      </form>
    </AuthShell>
  );
}

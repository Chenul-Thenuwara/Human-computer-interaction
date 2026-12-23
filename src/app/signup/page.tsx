"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthLink } from "@/components/auth/AuthLink";
import { AuthShell, GoogleButton } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { pageAfterSignIn } from "@/lib/after-sign-in";
import { callServer, failureText } from "@/lib/admin-api";
import { useAuth } from "@/lib/auth-context";
import { authErrorText } from "@/lib/auth-errors";
import { createUserProfile, nameAccount, signInWithGoogle, signUp } from "@/lib/firebase";

const noChanges = () => () => {};

export default function SignUpPage() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invite = useSyncExternalStore(noChanges, () => new URLSearchParams(window.location.search).get("invite"), () => null);

  useEffect(() => {
    if (!loading && user && !busy && !new URLSearchParams(window.location.search).get("invite")) router.replace(pageAfterSignIn(window.location.search) ?? "/dashboard");
  }, [user, loading, busy, router]);

  /** The page is opened again afterwards, so the new role counts everywhere */
  const accept = async () => {
    setError(null);
    setBusy(true);
    try {
      await callServer("/api/invites", "POST", { token: invite });
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the role is read again only when the page loads
      window.location.assign("/dashboard");
    } catch (problem) {
      console.error("The invitation wasn't accepted:", problem);
      setError(failureText(problem, "The invitation couldn't be used. Please try again."));
      setBusy(false);
    }
  };

  const create = async (start: () => ReturnType<typeof signUp>) => {
    setError(null);
    setBusy(true);
    try {
      const { user: account } = await start();
      if (account.displayName || !name.trim()) await createUserProfile(account.uid, account.email ?? email, account.displayName ?? undefined);
      else await nameAccount(account, name.trim());
      localStorage.setItem("loginTime", Date.now().toString());
      if (invite) return await accept();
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

  if (invite && user) return (
    <AuthShell title="Join as a designer" subtitle="You are invited to design rooms for customers.">
      <div className="space-y-5">
        <p>You are signed in as <span className="break-all font-medium">{user.email}</span>. This account becomes a designer&apos;s account, and customers can send it their requests.</p>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="button" disabled={busy} onClick={accept} className="h-12 w-full rounded-xl text-base">{busy ? "One moment…" : "Join as a designer"}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => void logout()} className="h-12 w-full">Use another account</Button>
      </div>
    </AuthShell>
  );

  return (
    <AuthShell title={invite ? "Join as a designer" : "Create an account"} subtitle={invite ? "You are invited to design rooms for customers." : "Design rooms and see them in 3D."}>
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
          Already have an account? <AuthLink href={invite ? `/login?next=${encodeURIComponent(`/signup?invite=${invite}`)}` : "/login"}>Sign in</AuthLink>
        </p>
      </form>
    </AuthShell>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { authErrorText } from "@/lib/auth-errors";
import { resetPassword } from "@/lib/firebase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await resetPassword(email.trim());
      setSentTo(email.trim());
    } catch (problem) {
      // Don't reveal which emails have accounts
      if ((problem as { code?: string }).code === "auth/user-not-found") setSentTo(email.trim());
      else {
        console.error("Password reset failed:", problem);
        setError(authErrorText(problem, "The email couldn't be sent. Please try again."));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a link to choose a new one." back={{ href: "/login", label: "Sign in" }}>
      {sentTo ? (
        <div className="space-y-5">
          <Notice tone="success">If {sentTo} has a Prism account, a reset link is on its way. Check your spam folder too.</Notice>
          <Button variant="outline" className="h-12 w-full rounded-xl text-base" onClick={() => setSentTo(null)}>Use a different email</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Email">
            <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className={fieldClass} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl text-base">{busy ? "Sending…" : "Send reset link"}</Button>
        </form>
      )}
    </AuthShell>
  );
}

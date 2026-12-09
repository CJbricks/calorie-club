/**
 * auth/page.js
 * Friendly magic-link sign-in for family sharing. Chamonix House look,
 * mobile-first. Linked from Account; defaults next to /account.
 */

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { LoadingScreen } from "@/components/LoadingScreen";

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next")?.startsWith("/") ? params.get("next") : "/account";
  const { configured, ready, isSignedIn, signInWithMagicLink } = useAuth();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState(params.get("error") || "");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!ready) return <LoadingScreen />;

  if (!configured) {
    return (
      <AppShell>
        <h1 className="section-title">Family sharing</h1>
        <p className="muted">
          Family sync is not connected on this deploy yet. The app still works
          on this phone with local storage.
        </p>
        <Link href="/account" className="btn btn-ghost btn-block" style={{ textAlign: "center" }}>
          Back to Account
        </Link>
      </AppShell>
    );
  }

  if (isSignedIn) {
    return (
      <AppShell>
        <h1 className="section-title">You’re signed in</h1>
        <p className="muted">Head to Account to invite your partner.</p>
        <button
          type="button"
          className="btn btn-accent btn-block"
          onClick={() => router.push(nextPath || "/account")}
        >
          Continue
        </button>
      </AppShell>
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      await signInWithMagicLink(email, { next: nextPath });
      setSent(true);
      setStatus(
        "Check your email for a sign-in link. Open it on this phone, in this same browser.",
      );
    } catch (err) {
      setStatus(err?.message || "Could not send the link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <section className="auth-hero">
        <p className="auth-eyebrow">Calorie Club</p>
        <h1 className="section-title" style={{ marginBottom: 8 }}>
          Sign in to share
        </h1>
        <p className="muted" style={{ marginTop: 0 }}>
          One household, two phones. We{"\u2019"}ll email you a sign-in link — no
          password. Open that link on this phone, in this same browser.
        </p>
      </section>

      {status ? (
        <p className="card" style={{ padding: 12 }} role="status">
          {status}
        </p>
      ) : null}

      {sent ? (
        <div className="card" style={{ padding: 16 }}>
          <p style={{ marginTop: 0 }}>
            Link sent to <strong>{email.trim()}</strong>. Open it on this phone, in
            this same browser, to finish signing in.
          </p>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setSent(false)}>
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="card" style={{ padding: 16 }}>
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <button type="submit" className="btn btn-accent btn-block" disabled={busy}>
            {busy ? "Sending…" : "Email me a sign-in link"}
          </button>
        </form>
      )}

      <p style={{ marginTop: 20 }}>
        <Link href="/account" className="muted">
          ← Account
        </Link>
      </p>
    </AppShell>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <AuthForm />
    </Suspense>
  );
}

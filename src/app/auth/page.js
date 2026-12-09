/**
 * auth/page.js
 * Friendly magic-link sign-in for family sharing. Chamonix House look,
 * mobile-first. Hidden behind Settings when Supabase is not configured.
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
  const nextPath = params.get("next")?.startsWith("/") ? params.get("next") : "/settings";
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
        <Link href="/settings" className="btn btn-ghost btn-block" style={{ textAlign: "center" }}>
          Back to Settings
        </Link>
      </AppShell>
    );
  }

  if (isSignedIn) {
    return (
      <AppShell>
        <h1 className="section-title">You’re signed in</h1>
        <p className="muted">Head to Settings → Family to invite your partner.</p>
        <button
          type="button"
          className="btn btn-accent btn-block"
          onClick={() => router.push(nextPath || "/settings")}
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
      setStatus("Check your email for a magic link. Open it on this phone.");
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
          One household, two phones. We’ll email you a magic link — no password.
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
            Link sent to <strong>{email.trim()}</strong>. Tap it in your mail app
            to finish signing in.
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
            {busy ? "Sending…" : "Email me a magic link"}
          </button>
        </form>
      )}

      <p style={{ marginTop: 20 }}>
        <Link href="/settings" className="muted">
          ← Settings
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

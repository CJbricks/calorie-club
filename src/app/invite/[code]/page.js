/**
 * invite/[code]/page.js
 * Opening a shareable household invite while signed in joins that home.
 * Signed-out visitors are sent through magic-link sign-in first.
 */

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { LoadingScreen } from "@/components/LoadingScreen";
import { normalizeInviteCode } from "@/lib/household";

export default function InvitePage() {
  const params = useParams();
  const router = useRouter();
  const code = normalizeInviteCode(params.code);
  const { configured, ready, isSignedIn, joinWithInviteCode } = useAuth();
  const [status, setStatus] = useState("");
  const [joined, setJoined] = useState(false);
  const joinStarted = useRef(false);

  useEffect(() => {
    if (!ready || !configured || !isSignedIn || !code || joinStarted.current) return undefined;
    joinStarted.current = true;
    let cancelled = false;
    joinWithInviteCode(code)
      .then((household) => {
        if (cancelled) return;
        setJoined(true);
        setStatus(`Joined ${household.name || "the household"}.`);
        setTimeout(() => router.replace("/account"), 900);
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus(err?.message || "Could not join that household.");
      });
    return () => {
      cancelled = true;
    };
  }, [ready, configured, isSignedIn, code, joinWithInviteCode, router]);

  if (!ready) return <LoadingScreen />;

  if (!configured) {
    return (
      <AppShell>
        <h1 className="section-title">Invite</h1>
        <p className="muted">Family sharing is not connected on this deploy yet.</p>
        <Link href="/" className="btn btn-ghost btn-block" style={{ textAlign: "center" }}>
          Back home
        </Link>
      </AppShell>
    );
  }

  if (!isSignedIn) {
    return (
      <AppShell>
        <h1 className="section-title">Join the family kitchen</h1>
        <p className="muted">
          Sign in first, then we{"\u2019"}ll add you with invite code{" "}
          <strong>{code}</strong>. Use the sign-in link on this phone, in this
          same browser.
        </p>
        <Link
          href={`/auth?next=${encodeURIComponent(`/invite/${code}`)}`}
          className="btn btn-accent btn-block"
          style={{ textAlign: "center" }}
        >
          Sign in to join
        </Link>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="section-title">Joining household</h1>
      <p className="muted">Invite code: {code}</p>
      {status ? (
        <p className="card" style={{ padding: 12 }} role="status">
          {status}
        </p>
      ) : (
        <p className="muted">{joined ? "Done." : "Joining…"}</p>
      )}
      <Link href="/account" className="muted">
        Open Account
      </Link>
    </AppShell>
  );
}

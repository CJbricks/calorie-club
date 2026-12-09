/**
 * FamilyAccountPanel.js
 * Account / family-sharing body: magic-link sign-in when signed out;
 * household invite, members, and sign-out when signed in. Used by /account.
 */

"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useAppData } from "@/components/DataProvider";
import {
  buildInviteUrl,
  formatInviteShareText,
  normalizeInviteCode,
} from "@/lib/household";
import { rotateInviteCode } from "@/lib/householdApi";
import { buildSmsUrl, copyText, shareText } from "@/lib/share";
import { resolveSiteUrl } from "@/lib/siteUrl";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function FamilyAccountPanel({ initialStatus = "" }) {
  const {
    uploadOffer,
    acceptLocalUpload,
    dismissLocalUpload,
    syncError,
    syncing,
  } = useAppData();
  const {
    configured,
    isSignedIn,
    user,
    household,
    members,
    membership,
    signOut,
    refreshHousehold,
    joinWithInviteCode,
    signInWithMagicLink,
  } = useAuth();

  const [status, setStatus] = useState(initialStatus);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [busyFamily, setBusyFamily] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busyAuth, setBusyAuth] = useState(false);

  const inviteCode = household?.inviteCode || "";
  const inviteUrl = inviteCode ? buildInviteUrl(inviteCode, resolveSiteUrl()) : "";

  async function shareInvite() {
    if (!inviteCode || !inviteUrl) return;
    const text = formatInviteShareText({
      householdName: household?.name,
      inviteUrl,
      inviteCode,
    });
    const shared = await shareText(text, "Calorie Club invite");
    if (shared.ok) {
      setStatus("Invite shared.");
      return;
    }
    if (shared.method === "share-abort") {
      setStatus("Share canceled.");
      return;
    }
    window.location.href = buildSmsUrl(text);
    setStatus("Opening Messages…");
  }

  async function copyInvite() {
    if (!inviteUrl || !inviteCode) return;
    const text = formatInviteShareText({
      householdName: household?.name,
      inviteUrl,
      inviteCode,
    });
    await copyText(text);
    setStatus("Invite copied.");
  }

  async function onRotateCode() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !household?.id) return;
    setBusyFamily(true);
    try {
      await rotateInviteCode(supabase, household.id);
      await refreshHousehold();
      setStatus("New invite code ready.");
    } catch (err) {
      setStatus(err?.message || "Could not refresh invite code.");
    } finally {
      setBusyFamily(false);
    }
  }

  async function onJoinCode(e) {
    e.preventDefault();
    setBusyFamily(true);
    try {
      const joined = await joinWithInviteCode(normalizeInviteCode(inviteCodeInput));
      setStatus(`Joined ${joined.name || "household"}.`);
      setInviteCodeInput("");
    } catch (err) {
      setStatus(err?.message || "Could not join.");
    } finally {
      setBusyFamily(false);
    }
  }

  async function onMagicLink(e) {
    e.preventDefault();
    setBusyAuth(true);
    setStatus("");
    try {
      await signInWithMagicLink(email, { next: "/account" });
      setSent(true);
      setStatus(
        "Check your email for a sign-in link. Open it on this phone, in this same browser.",
      );
    } catch (err) {
      setStatus(err?.message || "Could not send the link.");
    } finally {
      setBusyAuth(false);
    }
  }

  return (
    <div className="family-section">
      {status ? (
        <p className="card" style={{ padding: 12 }} role="status">
          {status}
        </p>
      ) : null}
      {syncError ? (
        <p className="card" style={{ padding: 12, borderColor: "var(--danger)" }} role="status">
          Sync: {syncError}
        </p>
      ) : null}

      {!configured ? (
        <p className="muted" style={{ marginTop: 0 }}>
          Family sharing is not connected on this deploy yet. Recipes stay on
          this phone until Supabase is linked — see <code>SUPABASE_SETUP.md</code>.
        </p>
      ) : !isSignedIn ? (
        <div className="card" style={{ padding: 16 }}>
          <p style={{ marginTop: 0 }}>
            Create an account or sign in with email so you can share recipes with
            your family. We{"\u2019"}ll send a sign-in link — no password. Open that
            link on this phone, in this same browser.
          </p>
          {sent ? (
            <>
              <p>
                Link sent to <strong>{email.trim()}</strong>. Open it on this phone,
                in this same browser, to finish signing in.
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={() => {
                  setSent(false);
                  setStatus("");
                }}
              >
                Use a different email
              </button>
            </>
          ) : (
            <form onSubmit={onMagicLink}>
              <div className="field">
                <label htmlFor="account-email">Email</label>
                <input
                  id="account-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <button type="submit" className="btn btn-accent btn-block" disabled={busyAuth}>
                {busyAuth ? "Sending…" : "Email me a sign-in link"}
              </button>
            </form>
          )}
          <p className="muted" style={{ marginBottom: 0, marginTop: 14, fontSize: "0.85rem" }}>
            Prefer the dedicated sign-in page?{" "}
            <Link href="/auth?next=/account" style={{ color: "var(--accent)", textDecoration: "underline" }}>
              Open sign in
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="card" style={{ padding: 16 }}>
          <p className="muted" style={{ marginTop: 0, marginBottom: 8 }}>
            Signed in as {user?.email || "family member"}
            {syncing ? " · syncing…" : ""}
          </p>
          <p
            style={{
              margin: "0 0 8px",
              fontFamily: "var(--font-libre-bodoni), Georgia, serif",
              fontSize: "1.2rem",
              color: "var(--accent)",
            }}
          >
            {household?.name || "Our kitchen"}
          </p>
          <p className="muted" style={{ marginTop: 0 }}>
            Invite code: <strong>{inviteCode || "—"}</strong>
          </p>

          {uploadOffer ? (
            <div className="card" style={{ padding: 12, marginBottom: 12, background: "var(--cream)" }}>
              <p style={{ marginTop: 0 }}>
                This phone has recipes that aren{"\u2019"}t in the household yet. Upload
                them once so nothing is lost?
              </p>
              <div style={{ display: "grid", gap: 8 }}>
                <button type="button" className="btn btn-accent btn-block" onClick={acceptLocalUpload}>
                  Upload this phone{"\u2019"}s data
                </button>
                <button type="button" className="btn btn-ghost btn-block" onClick={dismissLocalUpload}>
                  Keep household data instead
                </button>
              </div>
            </div>
          ) : null}

          <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
            <button type="button" className="btn btn-accent btn-block" onClick={shareInvite} disabled={!inviteUrl}>
              Text / share invite
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={copyInvite} disabled={!inviteUrl}>
              Copy invite link
            </button>
            {membership?.role === "owner" ? (
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={onRotateCode}
                disabled={busyFamily}
              >
                New invite code
              </button>
            ) : null}
          </div>

          <h3
            style={{
              margin: "0 0 8px",
              fontSize: "0.85rem",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Members
          </h3>
          <ul style={{ listStyle: "none", padding: 0, margin: "0 0 16px" }}>
            {(members || []).map((m) => (
              <li
                key={m.userId}
                style={{
                  padding: "10px 0",
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span>{m.email || m.displayName || "Member"}</span>
                <span className="muted" style={{ textTransform: "capitalize" }}>
                  {m.role}
                </span>
              </li>
            ))}
          </ul>

          <form onSubmit={onJoinCode}>
            <div className="field">
              <label htmlFor="join-code">Have an invite code?</label>
              <input
                id="join-code"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="KITCHEN-AB12"
                autoCapitalize="characters"
              />
            </div>
            <button
              type="submit"
              className="btn btn-ghost btn-block"
              disabled={busyFamily || !inviteCodeInput.trim()}
            >
              Join household
            </button>
          </form>

          <button
            type="button"
            className="btn btn-danger btn-block"
            style={{ marginTop: 16 }}
            onClick={async () => {
              await signOut();
              setStatus("Signed out. Data stays on this phone.");
              setSent(false);
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

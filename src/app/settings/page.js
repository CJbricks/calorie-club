/**
 * settings/page.js
 * Backup tools plus Family sharing: magic-link sign-in, household
 * members, and a textable invite link/code. JSON export/import stays.
 */

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/components/AuthProvider";
import { PageHero } from "@/components/PageHero";
import { useAppData } from "@/components/DataProvider";
import {
  buildInviteUrl,
  formatInviteShareText,
  normalizeInviteCode,
} from "@/lib/household";
import { rotateInviteCode } from "@/lib/householdApi";
import { buildSmsUrl, copyText, shareText } from "@/lib/share";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SettingsPage() {
  const {
    ready,
    recipes,
    exportData,
    importData,
    removeSampleData,
    uploadOffer,
    acceptLocalUpload,
    dismissLocalUpload,
    syncError,
    syncing,
  } = useAppData();
  const {
    configured,
    ready: authReady,
    isSignedIn,
    user,
    household,
    members,
    membership,
    signOut,
    refreshHousehold,
    joinWithInviteCode,
  } = useAuth();
  const fileRef = useRef(null);
  const [status, setStatus] = useState("");
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [busyFamily, setBusyFamily] = useState(false);
  const sampleCount = recipes.filter((r) => r.isSample).length;
  const inviteCode = household?.inviteCode || "";
  const inviteUrl =
    inviteCode && typeof window !== "undefined"
      ? buildInviteUrl(inviteCode, window.location.origin)
      : "";

  if (!ready || !authReady) return <LoadingScreen />;

  async function onExport() {
    const data = await exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calorie-club-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Backup downloaded.");
  }

  async function onImport(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      await importData(payload);
      setStatus("Import complete.");
    } catch (err) {
      setStatus(err?.message || "Import failed.");
    }
  }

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

  return (
    <AppShell>
      <PageHero
        title="Settings"
        subtitle="Your kitchen, your way."
        imageSrc="/hero-kitchen.jpg"
        imageAlt="A man and woman cooking together at a gas range in a warm kitchen"
        objectPosition="38% 45%"
        priority
      />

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

      <section className="family-section" style={{ marginTop: 8, marginBottom: 24 }}>
        <h2 className="section-title" style={{ fontSize: "1.35rem" }}>
          Family
        </h2>
        {!configured ? (
          <p className="muted" style={{ marginTop: 0 }}>
            Family sharing is not connected on this deploy yet. Recipes stay on
            this phone until Supabase is linked — see <code>SUPABASE_SETUP.md</code>.
          </p>
        ) : !isSignedIn ? (
          <div className="card" style={{ padding: 16 }}>
            <p style={{ marginTop: 0 }}>
              Sign in with a magic link so you and your partner share one kitchen.
            </p>
            <Link href="/auth" className="btn btn-accent btn-block" style={{ textAlign: "center" }}>
              Sign in
            </Link>
          </div>
        ) : (
          <div className="card" style={{ padding: 16 }}>
            <p className="muted" style={{ marginTop: 0, marginBottom: 8 }}>
              Signed in as {user?.email || "family member"}
              {syncing ? " · syncing…" : ""}
            </p>
            <p style={{ margin: "0 0 8px", fontFamily: "var(--font-libre-bodoni), Georgia, serif", fontSize: "1.2rem", color: "var(--accent)" }}>
              {household?.name || "Our kitchen"}
            </p>
            <p className="muted" style={{ marginTop: 0 }}>
              Invite code: <strong>{inviteCode || "—"}</strong>
            </p>

            {uploadOffer ? (
              <div className="card" style={{ padding: 12, marginBottom: 12, background: "var(--cream)" }}>
                <p style={{ marginTop: 0 }}>
                  This phone has recipes that aren’t in the household yet. Upload
                  them once so nothing is lost?
                </p>
                <div style={{ display: "grid", gap: 8 }}>
                  <button type="button" className="btn btn-accent btn-block" onClick={acceptLocalUpload}>
                    Upload this phone’s data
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

            <h3 style={{ margin: "0 0 8px", fontSize: "0.85rem", letterSpacing: "0.08em", textTransform: "uppercase" }}>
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
              <button type="submit" className="btn btn-ghost btn-block" disabled={busyFamily || !inviteCodeInput.trim()}>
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
              }}
            >
              Sign out
            </button>
          </div>
        )}
      </section>

      <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
        <button type="button" className="btn btn-accent btn-block" onClick={onExport}>
          Export JSON backup
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => fileRef.current?.click()}>
          Import JSON backup
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => onImport(e.target.files?.[0])}
        />
        <button
          type="button"
          className="btn btn-danger btn-block"
          disabled={sampleCount === 0}
          onClick={async () => {
            await removeSampleData();
            setStatus(`Removed ${sampleCount} sample recipe${sampleCount === 1 ? "" : "s"}.`);
          }}
        >
          Remove sample recipes ({sampleCount})
        </button>
      </div>

      <section style={{ marginTop: 28 }}>
        <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
          About
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {configured
            ? "When you’re signed in, recipes, plans, shopping, favorites, and the eaten log sync across household phones. IndexedDB still caches data offline."
            : "Calorie Club keeps recipes, meal plans, and shopping lists on this device until family sharing is connected."}
        </p>
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          Photos by{" "}
          <a href="https://unsplash.com/@soroushkarimi" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Soroush Karimi
          </a>
          ,{" "}
          <a href="https://unsplash.com/@thoughtcatalog" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Thought Catalog
          </a>
          ,{" "}
          <a href="https://unsplash.com/@brittaniburns" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Brittani Burns
          </a>
          ,{" "}
          <a href="https://unsplash.com/@rapdelarea" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Rap Dela Rea
          </a>
          ,{" "}
          <a href="https://unsplash.com/@ozym" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Osmany M Leyva Aldana
          </a>
          ,{" "}
          <a href="https://unsplash.com/@fikrirasyid" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Fikri Rasyid
          </a>
          , and{" "}
          <a href="https://unsplash.com/@beccatapert" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Becca Tapert
          </a>{" "}
          on Unsplash. Full credits are on the{" "}
          <Link href="/privacy" style={{ color: "var(--accent)", textDecoration: "underline" }}>
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <p style={{ marginTop: 24 }}>
        <Link href="/" className="muted">
          ← Back to Recipe Book
        </Link>
      </p>
    </AppShell>
  );
}

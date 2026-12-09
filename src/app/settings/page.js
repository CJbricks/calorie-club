/**
 * settings/page.js
 * Backup tools and about/credits. Family sharing lives on /account
 * (header person icon); Settings keeps a quiet link there.
 */

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/components/AuthProvider";
import { PageHero } from "@/components/PageHero";
import { useAppData } from "@/components/DataProvider";

export default function SettingsPage() {
  const { ready, recipes, exportData, importData, removeSampleData, syncError, syncing } =
    useAppData();
  const { configured, ready: authReady, isSignedIn } = useAuth();
  const fileRef = useRef(null);
  const [status, setStatus] = useState("");
  const sampleCount = recipes.filter((r) => r.isSample).length;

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

      <section className="card" style={{ padding: 16, marginBottom: 20 }}>
        <h2 className="section-title" style={{ fontSize: "1.25rem", marginTop: 0 }}>
          Account &amp; family
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {isSignedIn
            ? `Signed in${syncing ? " · syncing…" : ""}. Manage invites and household members on Account.`
            : configured
              ? "Sign in from Account to share recipes with your family."
              : "Family sharing isn’t connected on this deploy yet."}
        </p>
        <Link href="/account" className="btn btn-accent btn-block" style={{ textAlign: "center" }}>
          Open Account
        </Link>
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

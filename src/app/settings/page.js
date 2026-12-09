/**
 * settings/page.js
 * Backup tools: export/import JSON, remove sample recipes, and a quiet
 * link from the Recipe Book footer so the top nav stays at three items.
 */

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAppData } from "@/components/DataProvider";

export default function SettingsPage() {
  const { ready, recipes, exportData, importData, removeSampleData } = useAppData();
  const fileRef = useRef(null);
  const [status, setStatus] = useState("");
  const sampleCount = recipes.filter((r) => r.isSample).length;

  if (!ready) return <LoadingScreen />;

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
      <h1 className="section-title">Settings</h1>
      <p className="muted">Back up your recipes and meal plan, or clear the sample data.</p>

      {status ? (
        <p className="card" style={{ padding: 12 }} role="status">
          {status}
        </p>
      ) : null}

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
          Calorie Club keeps recipes, meal plans, and shopping lists on this
          device. No account required for v1.
        </p>
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          Hero photo by{" "}
          <a
            href="https://unsplash.com/@soroushkarimi"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--accent)", textDecoration: "underline" }}
          >
            Soroush Karimi
          </a>
          ; share image by{" "}
          <a
            href="https://unsplash.com/@beccatapert"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--accent)", textDecoration: "underline" }}
          >
            Becca Tapert
          </a>{" "}
          on Unsplash.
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

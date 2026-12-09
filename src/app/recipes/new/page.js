/**
 * recipes/new/page.js
 * Create a brand-new recipe — type it in, or paste a link to pre-fill
 * the form for review (nothing is saved until she taps Save).
 */

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageHero } from "@/components/PageHero";
import { RecipeForm } from "@/components/RecipeForm";
import { useAppData } from "@/components/DataProvider";
import { createEmptyRecipe } from "@/lib/storage";

function sharedRecipeUrl(params) {
  return (
    params.get("url") ||
    (params.get("text") || "").match(/https?:\/\/\S+/)?.[0] ||
    ""
  );
}

function NewRecipeInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, upsertRecipe } = useAppData();
  const sharedUrl = sharedRecipeUrl(params);
  const [mode, setMode] = useState(sharedUrl ? "link" : "form"); // link | form
  const [link, setLink] = useState(sharedUrl);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [initial, setInitial] = useState(() => createEmptyRecipe());
  const [formKey, setFormKey] = useState(0);

  if (!ready) return <LoadingScreen />;

  async function importFromLink(e) {
    e?.preventDefault?.();
    const url = link.trim();
    if (!url) {
      setImportError("Paste a recipe link first.");
      return;
    }
    setImporting(true);
    setImportError("");
    try {
      const res = await fetch("/api/recipes/from-link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Import failed.");
      }
      const base = createEmptyRecipe();
      setInitial({
        ...base,
        ...data.recipe,
        id: base.id,
        createdAt: base.createdAt,
        updatedAt: base.updatedAt,
        sourceUrl: data.recipe.sourceUrl || data.sourceUrl || url,
      });
      setFormKey((k) => k + 1);
      setMode("form");
    } catch (err) {
      setImportError(err?.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <AppShell>
      <PageHero
        title="New recipe"
        subtitle="Type it in, or paste a link."
        imageSrc="/hero-kitchen.jpg"
        imageAlt="A man and woman cooking together at a gas range in a warm kitchen"
        objectPosition="38% 45%"
      />

      <div className="chip-row" style={{ marginBottom: 16 }} role="group" aria-label="Add recipe method">
        <button
          type="button"
          className={`chip ${mode === "form" ? "active" : ""}`}
          onClick={() => setMode("form")}
        >
          Type it in
        </button>
        <button
          type="button"
          className={`chip ${mode === "link" ? "active" : ""}`}
          onClick={() => setMode("link")}
        >
          From link
        </button>
      </div>

      {mode === "link" ? (
        <form onSubmit={importFromLink} className="card" style={{ padding: 16, marginBottom: 16 }}>
          <p className="muted" style={{ marginTop: 0 }}>
            Paste a recipe URL. We’ll fill the form for you to review — nothing
            is saved until you tap Save.
          </p>
          <div className="field">
            <label htmlFor="import-url">Recipe link</label>
            <input
              id="import-url"
              type="url"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              placeholder="https://"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </div>
          {importError ? (
            <p style={{ color: "var(--danger)" }} role="alert">
              {importError}
            </p>
          ) : null}
          <button type="submit" className="btn btn-accent btn-block" disabled={importing}>
            {importing ? "Importing…" : "Import"}
          </button>
        </form>
      ) : null}

      {mode === "form" ? (
        <RecipeForm
          key={formKey}
          initial={initial}
          submitLabel="Save recipe"
          onSubmit={async (recipe) => {
            await upsertRecipe(recipe);
            router.replace(`/recipes/${recipe.id}`);
          }}
          onCancel={() => router.back()}
        />
      ) : null}
    </AppShell>
  );
}

export default function NewRecipePage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <NewRecipeInner />
    </Suspense>
  );
}

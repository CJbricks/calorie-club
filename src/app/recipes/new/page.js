/**
 * recipes/new/page.js
 * Create a brand-new recipe — type it in, paste a link, or paste recipe
 * text to pre-fill the form for review (nothing is saved until Save).
 */

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageHero } from "@/components/PageHero";
import { RecipeForm } from "@/components/RecipeForm";
import { useAppData } from "@/components/DataProvider";
import { importRecipeFromText } from "@/lib/recipeImport";
import { createEmptyRecipe } from "@/lib/storage";

function sharedRecipeUrl(params) {
  return (
    params.get("url") ||
    (params.get("text") || "").match(/https?:\/\/\S+/)?.[0] ||
    ""
  );
}

function applyDraft(setInitial, setFormKey, setMode, draft, fallbackUrl = "") {
  const base = createEmptyRecipe();
  setInitial({
    ...base,
    ...draft,
    id: base.id,
    createdAt: base.createdAt,
    updatedAt: base.updatedAt,
    sourceUrl: draft.sourceUrl || fallbackUrl || "",
  });
  setFormKey((k) => k + 1);
  setMode("form");
}

function NewRecipeInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, upsertRecipe } = useAppData();
  const sharedUrl = sharedRecipeUrl(params);
  const [mode, setMode] = useState(sharedUrl ? "link" : "form"); // link | paste | form
  const [link, setLink] = useState(sharedUrl);
  const [pasteText, setPasteText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [showPasteFallback, setShowPasteFallback] = useState(false);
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
        if (data.canPaste || res.status === 502 || res.status === 422) {
          setShowPasteFallback(true);
        }
        throw new Error(data.error || "Import failed.");
      }
      applyDraft(setInitial, setFormKey, setMode, data.recipe, data.sourceUrl || url);
      setShowPasteFallback(false);
    } catch (err) {
      setImportError(err?.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  function importFromPaste(e) {
    e?.preventDefault?.();
    const text = pasteText.trim();
    if (!text) {
      setImportError("Paste the recipe text first.");
      return;
    }
    setImportError("");
    try {
      const draft = importRecipeFromText(text, link.trim());
      applyDraft(setInitial, setFormKey, setMode, draft, link.trim());
      setShowPasteFallback(false);
    } catch (err) {
      setImportError(err?.message || "Couldn’t parse that recipe text.");
    }
  }

  return (
    <AppShell>
      <PageHero
        title="New recipe"
        subtitle="Type it in, paste a link, or paste the recipe text."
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
        <button
          type="button"
          className={`chip ${mode === "paste" ? "active" : ""}`}
          onClick={() => {
            setMode("paste");
            setShowPasteFallback(true);
          }}
        >
          Paste text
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
          {showPasteFallback ? (
            <div style={{ marginTop: 16 }}>
              <p className="muted" style={{ marginTop: 0 }}>
                Some sites block automatic import. Paste the ingredients (and steps)
                from the page and we’ll still pre-fill the form.
              </p>
              <div className="field">
                <label htmlFor="import-paste-inline">Recipe text</label>
                <textarea
                  id="import-paste-inline"
                  rows={8}
                  placeholder={"Title\n\nIngredients\n1 cup flour\n2 eggs\n\nInstructions\nMix and bake."}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-block"
                onClick={importFromPaste}
              >
                Prefill from text
              </button>
            </div>
          ) : (
            <p className="muted" style={{ marginBottom: 0, marginTop: 12 }}>
              Site blocking the link?{" "}
              <button
                type="button"
                className="linkish"
                style={{
                  background: "none",
                  border: 0,
                  padding: 0,
                  color: "var(--accent)",
                  textDecoration: "underline",
                  cursor: "pointer",
                  font: "inherit",
                }}
                onClick={() => {
                  setMode("paste");
                  setShowPasteFallback(true);
                }}
              >
                Paste the recipe text instead
              </button>
              .
            </p>
          )}
        </form>
      ) : null}

      {mode === "paste" ? (
        <form onSubmit={importFromPaste} className="card" style={{ padding: 16, marginBottom: 16 }}>
          <p className="muted" style={{ marginTop: 0 }}>
            Paste the title, ingredient list, and steps. We’ll parse the lines
            into the form for you to review.
          </p>
          <div className="field">
            <label htmlFor="import-paste">Recipe text</label>
            <textarea
              id="import-paste"
              rows={12}
              placeholder={"Kugel\n\nIngredients\n1 (8 ounce) package egg noodles\n6 eggs\n\nInstructions\nBoil noodles. Mix and bake."}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
          </div>
          {importError ? (
            <p style={{ color: "var(--danger)" }} role="alert">
              {importError}
            </p>
          ) : null}
          <button type="submit" className="btn btn-accent btn-block">
            Prefill form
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

/**
 * recipes/new/page.js
 * Create a brand-new recipe — type it in, paste a link, paste text,
 * import from photos, or speak it to pre-fill the form (nothing is saved until Save).
 */

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageHero } from "@/components/PageHero";
import { RecipeForm } from "@/components/RecipeForm";
import { VoiceRecordControl } from "@/components/VoiceRecordControl";
import { useAuth } from "@/components/AuthProvider";
import { useAppData } from "@/components/DataProvider";
import {
  PHOTO_IMPORT_MAX_IMAGES,
  resizeImageForPhotoImport,
} from "@/lib/imageResize";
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

function newLocalId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function NewRecipeInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, upsertRecipe } = useAppData();
  const { configured, isSignedIn, household } = useAuth();
  const sharedUrl = sharedRecipeUrl(params);
  const [mode, setMode] = useState(sharedUrl ? "link" : "form"); // link | paste | photo | voice | form
  const [link, setLink] = useState(sharedUrl);
  const [pasteText, setPasteText] = useState("");
  const [photos, setPhotos] = useState([]); // { id, previewUrl, dataUrl, mediaType }
  const [voiceRecording, setVoiceRecording] = useState(null); // { dataUrl, mediaType }
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [showPasteFallback, setShowPasteFallback] = useState(false);
  const [initial, setInitial] = useState(() => createEmptyRecipe());
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    return () => {
      photos.forEach((p) => {
        if (p.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(p.previewUrl);
      });
    };
    // Only on unmount — photos cleanup is handled per-remove too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  async function addPhotoFiles(fileList) {
    const incoming = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (!incoming.length) {
      setImportError("Choose photo files (JPG or PNG).");
      return;
    }
    setImportError("");
    const room = PHOTO_IMPORT_MAX_IMAGES - photos.length;
    if (room <= 0) {
      setImportError(`You can add up to ${PHOTO_IMPORT_MAX_IMAGES} photos.`);
      return;
    }
    const slice = incoming.slice(0, room);
    try {
      const next = [];
      for (const file of slice) {
        const resized = await resizeImageForPhotoImport(file);
        next.push({
          id: newLocalId("photo"),
          previewUrl: URL.createObjectURL(file),
          dataUrl: resized.dataUrl,
          mediaType: resized.mediaType,
        });
      }
      setPhotos((prev) => [...prev, ...next]);
      if (incoming.length > room) {
        setImportError(`Only the first ${PHOTO_IMPORT_MAX_IMAGES} photos were kept.`);
      }
    } catch (err) {
      setImportError(err?.message || "Couldn’t prepare those photos.");
    }
  }

  function removePhoto(id) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  function movePhoto(id, direction) {
    setPhotos((prev) => {
      const index = prev.findIndex((p) => p.id === id);
      if (index < 0) return prev;
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = prev.slice();
      const [item] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, item);
      return copy;
    });
  }

  async function importFromPhoto(e) {
    e?.preventDefault?.();
    if (!configured || !isSignedIn || !household?.id) {
      setImportError("Sign in on Account (and join a household) to import from photos. Or use Paste text.");
      setShowPasteFallback(true);
      return;
    }
    if (photos.length === 0) {
      setImportError("Add at least one photo of the recipe.");
      return;
    }
    setImporting(true);
    setImportError("");
    try {
      const res = await fetch("/api/recipes/from-photo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          images: photos.map((p) => ({
            dataUrl: p.dataUrl,
            mediaType: p.mediaType,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.canPaste) setShowPasteFallback(true);
        throw new Error(data.error || "Photo import failed.");
      }
      applyDraft(setInitial, setFormKey, setMode, data.recipe);
      setShowPasteFallback(false);
    } catch (err) {
      setImportError(err?.message || "Photo import failed.");
    } finally {
      setImporting(false);
    }
  }

  async function importFromVoice(e) {
    e?.preventDefault?.();
    if (!configured || !isSignedIn || !household?.id) {
      setImportError(
        "Sign in on Account (and join a household) to import from voice. Or use Paste text.",
      );
      setShowPasteFallback(true);
      return;
    }
    if (!voiceRecording?.dataUrl) {
      setImportError("Record the recipe first, then tap Fill recipe.");
      return;
    }
    setImporting(true);
    setImportError("");
    try {
      const res = await fetch("/api/recipes/from-voice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "recipe",
          audio: {
            dataUrl: voiceRecording.dataUrl,
            mediaType: voiceRecording.mediaType,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.canPaste) setShowPasteFallback(true);
        throw new Error(data.error || "Voice import failed.");
      }
      applyDraft(setInitial, setFormKey, setMode, data.recipe);
      setShowPasteFallback(false);
      setVoiceRecording(null);
    } catch (err) {
      setImportError(err?.message || "Voice import failed.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <AppShell>
      <PageHero
        title="New recipe"
        subtitle="Type it in, paste a link or text, snap a photo, or speak it."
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
        <button
          type="button"
          className={`chip ${mode === "photo" ? "active" : ""}`}
          onClick={() => setMode("photo")}
        >
          From photo
        </button>
        <button
          type="button"
          className={`chip ${mode === "voice" ? "active" : ""}`}
          onClick={() => setMode("voice")}
        >
          Speak it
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

      {mode === "photo" ? (
        <form onSubmit={importFromPhoto} className="card" style={{ padding: 16, marginBottom: 16 }}>
          <p className="muted" style={{ marginTop: 0 }}>
            Take or choose up to {PHOTO_IMPORT_MAX_IMAGES} photos (for example the
            ingredients page and the steps page). We’ll fill the form for review —
            nothing is saved until you tap Save. Photos are not stored.
          </p>
          {!configured || !isSignedIn || !household?.id ? (
            <p className="muted" style={{ marginTop: 0 }}>
              Photo import needs a signed-in household account. You can still{" "}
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
                onClick={() => setMode("paste")}
              >
                Paste text
              </button>{" "}
              without signing in.
            </p>
          ) : null}
          <div className="field">
            <label htmlFor="import-photos">Photos</label>
            <input
              id="import-photos"
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              disabled={importing || photos.length >= PHOTO_IMPORT_MAX_IMAGES}
              onChange={(e) => {
                addPhotoFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {photos.length > 0 ? (
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: "0 0 12px",
                display: "grid",
                gap: 10,
              }}
            >
              {photos.map((photo, index) => (
                <li
                  key={photo.id}
                  style={{
                    display: "flex",
                    gap: 12,
                    alignItems: "center",
                    border: "1px solid var(--border, #ddd)",
                    borderRadius: 12,
                    padding: 8,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.previewUrl || photo.dataUrl}
                    alt={`Recipe photo ${index + 1}`}
                    style={{
                      width: 72,
                      height: 72,
                      objectFit: "cover",
                      borderRadius: 8,
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>Photo {index + 1}</div>
                    <div className="muted" style={{ fontSize: "0.85rem" }}>
                      Reorder if needed so ingredients come before steps.
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ minHeight: 40, padding: "6px 10px" }}
                        disabled={index === 0 || importing}
                        onClick={() => movePhoto(photo.id, -1)}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ minHeight: 40, padding: "6px 10px" }}
                        disabled={index === photos.length - 1 || importing}
                        onClick={() => movePhoto(photo.id, 1)}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ minHeight: 40, padding: "6px 10px" }}
                        disabled={importing}
                        onClick={() => removePhoto(photo.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          {importing ? (
            <p role="status" style={{ marginTop: 0 }}>
              Reading your photos… this can take several seconds.
            </p>
          ) : null}

          {importError ? (
            <p style={{ color: "var(--danger)" }} role="alert">
              {importError}{" "}
              {showPasteFallback ? (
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
                  onClick={() => setMode("paste")}
                >
                  Paste text instead
                </button>
              ) : null}
            </p>
          ) : null}

          <button
            type="submit"
            className="btn btn-accent btn-block"
            disabled={importing || photos.length === 0}
          >
            {importing ? "Reading photos…" : "Import from photos"}
          </button>
        </form>
      ) : null}

      {mode === "voice" ? (
        <form onSubmit={importFromVoice} className="card" style={{ padding: 16, marginBottom: 16 }}>
          <p className="muted" style={{ marginTop: 0 }}>
            Speak the recipe — title, ingredients, and steps. We’ll fill the form
            for review — nothing is saved until you tap Save. Audio is not stored.
          </p>
          {!configured || !isSignedIn || !household?.id ? (
            <p className="muted" style={{ marginTop: 0 }}>
              Voice import needs a signed-in household account. You can still{" "}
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
                onClick={() => setMode("paste")}
              >
                Paste text
              </button>{" "}
              without signing in.
            </p>
          ) : null}

          <VoiceRecordControl
            disabled={importing}
            onRecordingChange={(rec) => {
              setVoiceRecording(
                rec
                  ? { dataUrl: rec.dataUrl, mediaType: rec.mediaType }
                  : null,
              );
              setImportError("");
            }}
          />

          {importing ? (
            <p role="status" style={{ marginTop: 12 }}>
              Listening for your recipe… this can take several seconds.
            </p>
          ) : null}

          {importError ? (
            <p style={{ color: "var(--danger)" }} role="alert">
              {importError}{" "}
              {showPasteFallback ? (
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
                  onClick={() => setMode("paste")}
                >
                  Paste text instead
                </button>
              ) : null}
            </p>
          ) : null}

          <button
            type="submit"
            className="btn btn-accent btn-block"
            style={{ marginTop: 12 }}
            disabled={importing || !voiceRecording?.dataUrl}
          >
            {importing ? "Filling recipe…" : "Fill recipe"}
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

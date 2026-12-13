/**
 * RecipeForm.js
 * Add/edit form for a recipe. Big tap targets, fraction-friendly Qty fields and numeric keyboards for
 * times, optional cook time + oven temp below steps,
 * and photo upload stored as a local data URL.
 */

"use client";

import { useRef, useState } from "react";
import { StepMicButton } from "@/components/StepMicButton";
import { COMMON_UNITS, RECIPE_CATEGORIES } from "@/lib/constants";
import { normalizeCategories } from "@/lib/eaten";
import {
  formatCookTime,
  formatOvenTemp,
  normalizeOvenTempUnit,
} from "@/lib/recipeMeta";
import { formatQuantity, parseQuantity } from "@/lib/units";

/** Show common fractions in the Qty field when loading a recipe. */
function quantityForInput(quantity) {
  if (quantity === "" || quantity == null) return "";
  const formatted = formatQuantity(quantity);
  if (formatted) return formatted;
  const parsed = parseQuantity(quantity);
  if (parsed === "" || parsed == null) return "";
  return formatQuantity(parsed) || String(parsed);
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function RecipeForm({ initial, onSubmit, onCancel, submitLabel = "Save" }) {
  const [recipe, setRecipe] = useState({
    ...initial,
    categories: normalizeCategories(initial),
    tags: Array.isArray(initial.tags) ? initial.tags : [],
    sourceUrl: initial.sourceUrl || "",
    sourceName: initial.sourceName || "",
    book: initial.book || "",
    page: initial.page || "",
    ovenTemp: initial.ovenTemp ?? "",
    ovenTempUnit: normalizeOvenTempUnit(initial.ovenTempUnit),
    ingredients: (initial.ingredients || []).map((ing) => ({
      ...ing,
      quantity: quantityForInput(ing.quantity),
    })),
  });
  const [tagDraft, setTagDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pendingDictateStepIdRef = useRef(null);

  function update(field, value) {
    setRecipe((r) => ({ ...r, [field]: value }));
  }

  function toggleCategory(id) {
    setRecipe((r) => {
      const current = normalizeCategories(r);
      const next = current.includes(id)
        ? current.filter((c) => c !== id)
        : [...current, id];
      return { ...r, categories: next.length ? next : current };
    });
  }

  function updateIngredient(index, field, value) {
    setRecipe((r) => {
      const ingredients = r.ingredients.slice();
      ingredients[index] = { ...ingredients[index], [field]: value };
      return { ...r, ingredients };
    });
  }

  function updateStep(index, text) {
    setRecipe((r) => {
      const steps = r.steps.slice();
      steps[index] = { ...steps[index], text };
      return { ...r, steps };
    });
  }

  async function onPhoto(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    // Keep photos modest so IndexedDB stays happy on a phone.
    const maxBytes = 1.5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError("Photo is too large (max about 1.5MB). Try a smaller one.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => update("photoDataUrl", String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!String(recipe.title || "").trim()) {
      setError("Please add a title.");
      return;
    }
    setSaving(true);
    try {
      const categories = normalizeCategories(recipe);
      if (categories.length === 0) {
        setError("Pick at least one category.");
        setSaving(false);
        return;
      }
      const cleaned = {
        ...recipe,
        title: recipe.title.trim(),
        categories,
        tags: (recipe.tags || []).map((t) => String(t).trim()).filter(Boolean),
        sourceUrl: String(recipe.sourceUrl || "").trim(),
        sourceName: String(recipe.sourceName || "").trim(),
        book: String(recipe.book || "").trim(),
        page: String(recipe.page || "").trim(),
        isFavorite: Boolean(recipe.isFavorite),
        servings: Number(recipe.servings) || 1,
        prepMinutes: Number(recipe.prepMinutes) || 0,
        cookMinutes:
          recipe.cookMinutes === "" || recipe.cookMinutes == null
            ? 0
            : Number(recipe.cookMinutes) || 0,
        ovenTemp:
          recipe.ovenTemp === "" || recipe.ovenTemp == null
            ? ""
            : Number(recipe.ovenTemp),
        ovenTempUnit: normalizeOvenTempUnit(recipe.ovenTempUnit),
        caloriesPerServing:
          recipe.caloriesPerServing === "" || recipe.caloriesPerServing == null
            ? ""
            : Number(recipe.caloriesPerServing) || "",
        ingredients: (recipe.ingredients || [])
          .map((ing) => {
            const item = String(ing.item || "").trim();
            const rawQty = ing.quantity;
            let quantity = "";
            if (rawQty !== "" && rawQty != null) {
              const parsed = parseQuantity(rawQty);
              if (parsed === null) {
                throw new Error(
                  `Couldn't read quantity "${rawQty}"${item ? ` for ${item}` : ""}. Try 1/3, 1 1/2, or 0.5.`,
                );
              }
              quantity = parsed === "" ? "" : parsed;
            }
            return {
              ...ing,
              item,
              note: String(ing.note || "").trim(),
              unit: String(ing.unit || "").trim(),
              quantity,
            };
          })
          .filter((ing) => ing.item),
        steps: (recipe.steps || [])
          .map((s) => ({ ...s, text: String(s.text || "").trim() }))
          .filter((s) => s.text),
      };
      delete cleaned.category;
      await onSubmit(cleaned);
    } catch (err) {
      setError(err?.message || "Could not save recipe.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="title">Title</label>
        <input
          id="title"
          value={recipe.title}
          onChange={(e) => update("title", e.target.value)}
          placeholder="e.g. Sheet-pan chicken"
          required
        />
      </div>

      <div className="field">
        <label>Categories</label>
        <div className="chip-row" role="group" aria-label="Categories">
          {RECIPE_CATEGORIES.map((c) => {
            const active = normalizeCategories(recipe).includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                className={`chip ${active ? "active" : ""}`}
                style={{ minHeight: 48 }}
                onClick={() => toggleCategory(c.id)}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="field">
        <label htmlFor="tags">Tags (optional)</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            id="tags"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            placeholder="e.g. weeknight"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const t = tagDraft.trim().replace(/^#/, "");
                if (!t) return;
                update("tags", [...new Set([...(recipe.tags || []), t])]);
                setTagDraft("");
              }
            }}
          />
          <button
            type="button"
            className="btn"
            style={{ flexShrink: 0 }}
            onClick={() => {
              const t = tagDraft.trim().replace(/^#/, "");
              if (!t) return;
              update("tags", [...new Set([...(recipe.tags || []), t])]);
              setTagDraft("");
            }}
          >
            Add
          </button>
        </div>
        {(recipe.tags || []).length > 0 ? (
          <div className="chip-row" style={{ marginTop: 8 }}>
            {(recipe.tags || []).map((t) => (
              <button
                key={t}
                type="button"
                className="chip active"
                onClick={() =>
                  update(
                    "tags",
                    (recipe.tags || []).filter((x) => x !== t),
                  )
                }
              >
                #{t} ×
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="sourceUrl">Recipe link (optional)</label>
        <input
          id="sourceUrl"
          type="url"
          inputMode="url"
          value={recipe.sourceUrl || ""}
          onChange={(e) => update("sourceUrl", e.target.value)}
          placeholder="https://"
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="field">
          <label htmlFor="book">Book (optional)</label>
          <input
            id="book"
            value={recipe.book || ""}
            onChange={(e) => update("book", e.target.value)}
            placeholder="e.g. Dessert Person"
          />
        </div>
        <div className="field">
          <label htmlFor="page">Page</label>
          <input
            id="page"
            value={recipe.page || ""}
            onChange={(e) => update("page", e.target.value)}
            placeholder="e.g. 112"
            inputMode="numeric"
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="field">
          <label htmlFor="servings">Servings</label>
          <input
            id="servings"
            type="number"
            inputMode="numeric"
            min="1"
            value={recipe.servings}
            onChange={(e) => update("servings", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="calories">Cal / serving</label>
          <input
            id="calories"
            type="number"
            inputMode="numeric"
            min="0"
            value={recipe.caloriesPerServing}
            onChange={(e) => update("caloriesPerServing", e.target.value)}
            placeholder="optional"
          />
        </div>
        <div className="field">
          <label htmlFor="prep">Prep min</label>
          <input
            id="prep"
            type="number"
            inputMode="numeric"
            min="0"
            value={recipe.prepMinutes}
            onChange={(e) => update("prepMinutes", e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="photo">Photo</label>
        <input
          id="photo"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => onPhoto(e.target.files?.[0])}
        />
        {recipe.photoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={recipe.photoDataUrl} alt="" className="recipe-photo" style={{ marginTop: 8 }} />
        ) : null}
        {recipe.photoDataUrl ? (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ marginTop: 8 }}
            onClick={() => update("photoDataUrl", "")}
          >
            Remove photo
          </button>
        ) : null}
      </div>

      <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
        Ingredients
      </h2>
      {(recipe.ingredients || []).map((ing, index) => (
        <div
          key={ing.id || index}
          className="card"
          style={{ padding: 12, marginBottom: 10 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>Qty</label>
              <input
                type="text"
                value={ing.quantity}
                onChange={(e) => updateIngredient(index, "quantity", e.target.value)}
                placeholder="e.g. 1/3"
                autoComplete="off"
                enterKeyHint="next"
              />
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>Unit</label>
              <input
                list="unit-list"
                value={ing.unit}
                onChange={(e) => updateIngredient(index, "unit", e.target.value)}
                placeholder="cup"
              />
            </div>
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Item</label>
            <input
              value={ing.item}
              onChange={(e) => updateIngredient(index, "item", e.target.value)}
              placeholder="flour"
            />
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Note</label>
            <input
              value={ing.note || ""}
              onChange={(e) => updateIngredient(index, "note", e.target.value)}
              placeholder="optional"
            />
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() =>
              setRecipe((r) => ({
                ...r,
                ingredients: r.ingredients.filter((_, i) => i !== index),
              }))
            }
          >
            Remove ingredient
          </button>
        </div>
      ))}
      <datalist id="unit-list">
        {COMMON_UNITS.filter(Boolean).map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      <button
        type="button"
        className="btn btn-ghost btn-block"
        style={{ marginBottom: 16 }}
        onClick={() =>
          setRecipe((r) => ({
            ...r,
            ingredients: [
              ...r.ingredients,
              { id: newId("ing"), quantity: "", unit: "", item: "", note: "" },
            ],
          }))
        }
      >
        Add ingredient
      </button>

      <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
        Steps
      </h2>
      {(recipe.steps || []).map((step, index) => (
        <div key={step.id || index} className="field">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 6,
            }}
          >
            <label htmlFor={`step-${index}`} style={{ marginBottom: 0 }}>
              Step {index + 1}
            </label>
            <StepMicButton
              existingText={step.text}
              label="Dictate step"
              onText={(text) => updateStep(index, text)}
              disabled={saving}
            />
          </div>
          <textarea
            id={`step-${index}`}
            value={step.text}
            onChange={(e) => updateStep(index, e.target.value)}
            rows={3}
          />
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() =>
              setRecipe((r) => ({
                ...r,
                steps: r.steps.filter((_, i) => i !== index),
              }))
            }
          >
            Remove step
          </button>
        </div>
      ))}
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "stretch",
          marginBottom: 16,
        }}
      >
        <button
          type="button"
          className="btn btn-ghost btn-block"
          style={{ marginBottom: 0 }}
          onClick={() =>
            setRecipe((r) => ({
              ...r,
              steps: [...r.steps, { id: newId("step"), text: "" }],
            }))
          }
        >
          Add step
        </button>
        <StepMicButton
          existingText=""
          label="Dictate new step"
          disabled={saving}
          onSessionEnd={() => {
            pendingDictateStepIdRef.current = null;
          }}
          onText={(text) => {
            const spoken = String(text || "").trim();
            if (!spoken) return;
            setRecipe((r) => {
              const steps = r.steps.slice();
              const pendingId = pendingDictateStepIdRef.current;
              const index = pendingId
                ? steps.findIndex((s) => s.id === pendingId)
                : -1;
              if (index >= 0) {
                steps[index] = { ...steps[index], text: spoken };
                return { ...r, steps };
              }
              const id = newId("step");
              pendingDictateStepIdRef.current = id;
              return { ...r, steps: [...steps, { id, text: spoken }] };
            });
          }}
        />
      </div>

      <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
        Cook time &amp; temp
      </h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Optional — leave blank for no-cook or no-oven recipes.
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
          gap: 12,
          marginBottom: 8,
        }}
      >
        <div className="field">
          <label htmlFor="cook-time">Cook time (min)</label>
          <input
            id="cook-time"
            type="number"
            inputMode="numeric"
            min="0"
            value={recipe.cookMinutes ?? ""}
            onChange={(e) => update("cookMinutes", e.target.value)}
            placeholder="e.g. 45"
          />
          {formatCookTime(recipe.cookMinutes) ? (
            <div className="muted" style={{ marginTop: 6, fontSize: "0.85rem" }}>
              Shows as {formatCookTime(recipe.cookMinutes)}
            </div>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="oven-temp">Oven temp</label>
          <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
            <input
              id="oven-temp"
              type="number"
              inputMode="numeric"
              min="0"
              value={recipe.ovenTemp ?? ""}
              onChange={(e) => update("ovenTemp", e.target.value)}
              placeholder="optional"
              style={{ flex: 1, minWidth: 0 }}
            />
            <div className="temp-unit-toggle" role="group" aria-label="Temperature unit">
              <button
                type="button"
                className={`chip ${normalizeOvenTempUnit(recipe.ovenTempUnit) === "F" ? "active" : ""}`}
                style={{ minHeight: 48, padding: "8px 12px" }}
                onClick={() => update("ovenTempUnit", "F")}
                aria-pressed={normalizeOvenTempUnit(recipe.ovenTempUnit) === "F"}
              >
                °F
              </button>
              <button
                type="button"
                className={`chip ${normalizeOvenTempUnit(recipe.ovenTempUnit) === "C" ? "active" : ""}`}
                style={{ minHeight: 48, padding: "8px 12px" }}
                onClick={() => update("ovenTempUnit", "C")}
                aria-pressed={normalizeOvenTempUnit(recipe.ovenTempUnit) === "C"}
              >
                °C
              </button>
            </div>
          </div>
          {formatOvenTemp(recipe.ovenTemp, recipe.ovenTempUnit) ? (
            <div className="muted" style={{ marginTop: 6, fontSize: "0.85rem" }}>
              Shows as {formatOvenTemp(recipe.ovenTemp, recipe.ovenTempUnit)}
            </div>
          ) : null}
        </div>
      </div>

      <div className="field">
        <label htmlFor="prepNotes">Food prep notes</label>
        <textarea
          id="prepNotes"
          value={recipe.prepNotes || ""}
          onChange={(e) => update("prepNotes", e.target.value)}
          placeholder="What to chop or marinate ahead…"
          rows={4}
        />
      </div>

      {error ? (
        <p style={{ color: "var(--danger)", marginBottom: 12 }} role="alert">
          {error}
        </p>
      ) : null}

      <div style={{ height: 88 }} aria-hidden />
      <div className="sticky-action">
        <div className="sticky-action-inner">
          {onCancel ? (
            <button type="button" className="btn btn-ghost" onClick={onCancel}>
              Cancel
            </button>
          ) : null}
          <button type="submit" className="btn btn-accent btn-block" disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

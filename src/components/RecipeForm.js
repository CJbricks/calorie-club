/**
 * RecipeForm.js
 * Add/edit form for a recipe. Big tap targets, numeric keyboards for
 * quantities and times, and photo upload stored as a local data URL.
 */

"use client";

import { useState } from "react";
import { COMMON_UNITS, RECIPE_CATEGORIES } from "@/lib/constants";

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function RecipeForm({ initial, onSubmit, onCancel, submitLabel = "Save" }) {
  const [recipe, setRecipe] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setRecipe((r) => ({ ...r, [field]: value }));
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
      const cleaned = {
        ...recipe,
        title: recipe.title.trim(),
        servings: Number(recipe.servings) || 1,
        prepMinutes: Number(recipe.prepMinutes) || 0,
        cookMinutes: Number(recipe.cookMinutes) || 0,
        caloriesPerServing:
          recipe.caloriesPerServing === "" || recipe.caloriesPerServing == null
            ? ""
            : Number(recipe.caloriesPerServing) || "",
        ingredients: (recipe.ingredients || [])
          .map((ing) => ({
            ...ing,
            item: String(ing.item || "").trim(),
            note: String(ing.note || "").trim(),
            unit: String(ing.unit || "").trim(),
            quantity:
              ing.quantity === "" || ing.quantity == null ? "" : Number(ing.quantity),
          }))
          .filter((ing) => ing.item),
        steps: (recipe.steps || [])
          .map((s) => ({ ...s, text: String(s.text || "").trim() }))
          .filter((s) => s.text),
      };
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
        <label htmlFor="category">Category</label>
        <select
          id="category"
          value={recipe.category || "dinner"}
          onChange={(e) => update("category", e.target.value)}
        >
          {RECIPE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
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
        <div className="field">
          <label htmlFor="cook">Cook min</label>
          <input
            id="cook"
            type="number"
            inputMode="numeric"
            min="0"
            value={recipe.cookMinutes}
            onChange={(e) => update("cookMinutes", e.target.value)}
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
                type="number"
                inputMode="decimal"
                step="any"
                value={ing.quantity}
                onChange={(e) => updateIngredient(index, "quantity", e.target.value)}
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
          <label htmlFor={`step-${index}`}>Step {index + 1}</label>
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
      <button
        type="button"
        className="btn btn-ghost btn-block"
        style={{ marginBottom: 16 }}
        onClick={() =>
          setRecipe((r) => ({
            ...r,
            steps: [...r.steps, { id: newId("step"), text: "" }],
          }))
        }
      >
        Add step
      </button>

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

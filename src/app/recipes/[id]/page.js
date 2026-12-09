/**
 * recipes/[id]/page.js
 * Recipe detail view: Family Favorite star, cook/edit, "We made this"
 * usage tracking, and undo for auto-logged past meal-plan days.
 */

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { FavoriteStar } from "@/components/FavoriteStar";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAppData } from "@/components/DataProvider";
import { RECIPE_CATEGORIES } from "@/lib/constants";
import { todayKey } from "@/lib/dates";
import {
  logsForRecipe,
  madeSummary,
  makeEatenId,
  normalizeCategories,
} from "@/lib/eaten";
import { isFavorite } from "@/lib/favorites";
import { formatIngredientLine } from "@/lib/ingredients";
import { formatCookTime, formatOvenTemp } from "@/lib/recipeMeta";

export default function RecipeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const {
    ready,
    recipes,
    eatenLog,
    deleteRecipe,
    addEatenLog,
    removeEatenLogMatch,
    toggleRecipeFavorite,
  } = useAppData();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [status, setStatus] = useState("");

  const recipe = useMemo(
    () => recipes.find((r) => r.id === params.id),
    [recipes, params.id],
  );

  const summary = recipe ? madeSummary(eatenLog, recipe.id) : "";
  const recentLogs = recipe ? logsForRecipe(eatenLog, recipe.id).slice(0, 5) : [];

  if (!ready) return <LoadingScreen />;
  if (!recipe) {
    return (
      <AppShell>
        <h1 className="section-title">Recipe not found</h1>
        <Link href="/" className="btn btn-ghost">
          Back to Recipe Book
        </Link>
      </AppShell>
    );
  }

  const cats = normalizeCategories(recipe);
  const favorited = isFavorite(recipe);

  async function markMade() {
    await addEatenLog({
      id: makeEatenId(),
      recipeId: recipe.id,
      date: todayKey(),
      mealSlot: "dinner",
      source: "manual",
    });
    setStatus("Logged for today — nice work.");
  }

  return (
    <AppShell>
      {recipe.photoDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={recipe.photoDataUrl} alt="" className="recipe-photo" style={{ marginBottom: 16 }} />
      ) : null}
      <div className="recipe-detail-title-row">
        <h1 className="section-title" style={{ marginBottom: 0, flex: 1 }}>
          {recipe.title}
        </h1>
        <FavoriteStar
          favorited={favorited}
          size="lg"
          onToggle={() => toggleRecipeFavorite(recipe.id)}
        />
      </div>
      <p className="muted" style={{ marginTop: 0 }}>
        {cats
          .map((id) => RECIPE_CATEGORIES.find((c) => c.id === id)?.label || id)
          .join(" · ")}
        {recipe.servings ? ` · ${recipe.servings} servings` : ""}
        {recipe.prepMinutes ? ` · ${recipe.prepMinutes}m prep` : ""}
        {formatCookTime(recipe.cookMinutes)
          ? ` · ${formatCookTime(recipe.cookMinutes)} cook`
          : ""}
        {formatOvenTemp(recipe.ovenTemp, recipe.ovenTempUnit)
          ? ` · ${formatOvenTemp(recipe.ovenTemp, recipe.ovenTempUnit)}`
          : ""}
        {recipe.caloriesPerServing ? ` · ${recipe.caloriesPerServing} cal/serving` : ""}
      </p>
      {summary ? (
        <p style={{ marginTop: 0, fontWeight: 600, color: "var(--accent)" }}>{summary}</p>
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>
          Not logged as made yet.
        </p>
      )}
      {(recipe.tags || []).length > 0 ? (
        <p className="muted" style={{ marginTop: 0 }}>
          {(recipe.tags || []).map((t) => `#${t}`).join(" ")}
        </p>
      ) : null}
      {recipe.sourceUrl ? (
        <p style={{ marginTop: 0 }}>
          <a
            href={recipe.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--accent)", textDecoration: "underline" }}
          >
            Source{recipe.sourceName ? `: ${recipe.sourceName}` : ""}
          </a>
        </p>
      ) : null}
      {recipe.book || recipe.page ? (
        <p className="muted" style={{ marginTop: 0 }}>
          {[
            recipe.book ? recipe.book : null,
            recipe.page ? `p. ${String(recipe.page).replace(/^p\.?\s*/i, "")}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}

      {status ? (
        <p className="card" style={{ padding: 12 }} role="status">
          {status}
        </p>
      ) : null}

      <div style={{ display: "grid", gap: 8, marginBottom: 20 }}>
        <button type="button" className="btn btn-accent btn-block" onClick={markMade}>
          We made this
        </button>
        <Link
          href={`/recipes/${recipe.id}/cook`}
          className="btn btn-block"
          style={{ textAlign: "center" }}
        >
          Cook mode
        </Link>
        <Link
          href={`/recipes/${recipe.id}/edit`}
          className="btn btn-ghost btn-block"
          style={{ textAlign: "center" }}
        >
          Edit recipe
        </Link>
      </div>

      {recentLogs.length > 0 ? (
        <section style={{ marginBottom: 20 }}>
          <h2 className="section-title" style={{ fontSize: "1.2rem" }}>
            Recent times made
          </h2>
          {recentLogs.map((log) => (
            <div
              key={log.id || `${log.date}-${log.mealSlot}`}
              className="card"
              style={{
                padding: 12,
                marginBottom: 8,
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                alignItems: "center",
              }}
            >
              <div>
                <div>{log.date}</div>
                <div className="muted" style={{ fontSize: "0.8rem", textTransform: "capitalize" }}>
                  {log.mealSlot || "meal"}
                  {log.source === "plan-auto" ? " · from meal plan" : ""}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: 44, padding: "8px 12px" }}
                onClick={async () => {
                  await removeEatenLogMatch({
                    recipeId: recipe.id,
                    date: log.date,
                    mealSlot: log.mealSlot,
                  });
                  setStatus("Removed that log entry.");
                }}
              >
                Undo
              </button>
            </div>
          ))}
        </section>
      ) : null}

      <h2 className="section-title" style={{ fontSize: "1.3rem" }}>
        Ingredients
      </h2>
      {(recipe.ingredients || []).length === 0 ? (
        <p className="muted">No ingredients listed yet.</p>
      ) : (
        <ul style={{ paddingLeft: 18, marginTop: 0 }}>
          {(recipe.ingredients || []).map((ing) => (
            <li key={ing.id} style={{ marginBottom: 8, fontSize: "1.05rem" }}>
              {formatIngredientLine(ing)}
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title" style={{ fontSize: "1.3rem" }}>
        Steps
      </h2>
      {(recipe.steps || []).length === 0 ? (
        <p className="muted">No steps listed yet.</p>
      ) : (
        <ol style={{ paddingLeft: 18, marginTop: 0 }}>
          {(recipe.steps || []).map((step) => (
            <li key={step.id} style={{ marginBottom: 12, fontSize: "1.05rem" }}>
              {step.text}
            </li>
          ))}
        </ol>
      )}

      {recipe.prepNotes ? (
        <>
          <h2 className="section-title" style={{ fontSize: "1.3rem" }}>
            Prep notes
          </h2>
          <div className="card" style={{ padding: 14, whiteSpace: "pre-wrap" }}>
            {recipe.prepNotes}
          </div>
        </>
      ) : null}

      <div style={{ marginTop: 28 }}>
        {!confirmDelete ? (
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => setConfirmDelete(true)}
          >
            Delete recipe
          </button>
        ) : (
          <div className="card" style={{ padding: 14 }}>
            <p style={{ marginTop: 0 }}>Delete “{recipe.title}”? This cannot be undone.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-block"
                onClick={async () => {
                  await deleteRecipe(recipe.id);
                  router.replace("/");
                }}
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>

      <p style={{ marginTop: 20 }}>
        <Link href="/" className="muted">
          ← Recipe Book
        </Link>
        {" · "}
        <Link href="/settings" className="muted">
          Settings
        </Link>
      </p>
    </AppShell>
  );
}

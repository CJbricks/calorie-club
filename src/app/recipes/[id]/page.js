/**
 * recipes/[id]/page.js
 * Recipe detail view with links to cook mode and edit, plus delete.
 */

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAppData } from "@/components/DataProvider";
import { formatIngredientLine } from "@/lib/ingredients";

export default function RecipeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { ready, recipes, deleteRecipe } = useAppData();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const recipe = useMemo(
    () => recipes.find((r) => r.id === params.id),
    [recipes, params.id],
  );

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

  return (
    <AppShell>
      {recipe.photoDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={recipe.photoDataUrl} alt="" className="recipe-photo" style={{ marginBottom: 16 }} />
      ) : null}
      <h1 className="section-title">{recipe.title}</h1>
      <p className="muted" style={{ marginTop: 0, textTransform: "capitalize" }}>
        {recipe.category}
        {recipe.servings ? ` · ${recipe.servings} servings` : ""}
        {recipe.prepMinutes || recipe.cookMinutes
          ? ` · ${recipe.prepMinutes || 0}m prep / ${recipe.cookMinutes || 0}m cook`
          : ""}
        {recipe.caloriesPerServing ? ` · ${recipe.caloriesPerServing} cal/serving` : ""}
      </p>

      <div style={{ display: "grid", gap: 8, marginBottom: 20 }}>
        <Link href={`/recipes/${recipe.id}/cook`} className="btn btn-accent btn-block" style={{ textAlign: "center" }}>
          Cook mode
        </Link>
        <Link href={`/recipes/${recipe.id}/edit`} className="btn btn-ghost btn-block" style={{ textAlign: "center" }}>
          Edit recipe
        </Link>
      </div>

      <h2 className="section-title" style={{ fontSize: "1.3rem" }}>
        Ingredients
      </h2>
      <ul style={{ paddingLeft: 18, marginTop: 0 }}>
        {(recipe.ingredients || []).map((ing) => (
          <li key={ing.id} style={{ marginBottom: 8, fontSize: "1.05rem" }}>
            {formatIngredientLine(ing)}
          </li>
        ))}
      </ul>

      <h2 className="section-title" style={{ fontSize: "1.3rem" }}>
        Steps
      </h2>
      <ol style={{ paddingLeft: 18, marginTop: 0 }}>
        {(recipe.steps || []).map((step) => (
          <li key={step.id} style={{ marginBottom: 12, fontSize: "1.05rem" }}>
            {step.text}
          </li>
        ))}
      </ol>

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
          <button type="button" className="btn btn-danger btn-block" onClick={() => setConfirmDelete(true)}>
            Delete recipe
          </button>
        ) : (
          <div className="card" style={{ padding: 14 }}>
            <p style={{ marginTop: 0 }}>Delete “{recipe.title}”? This cannot be undone.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirmDelete(false)}>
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

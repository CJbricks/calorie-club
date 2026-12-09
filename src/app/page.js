/**
 * page.js
 * Home route = Recipe Book. Big category chips (Breakfast, Dinner,
 * Desserts, Quick Meal Ideas), search, Family Favorites sort, and the
 * "What do we eat tonight?" card. Sticky "Add recipe" stays in thumb reach.
 */

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { HomeHero } from "@/components/HomeHero";
import { LoadingScreen } from "@/components/LoadingScreen";
import { TonightCard, TonightSheet } from "@/components/TonightPicker";
import { useAppData } from "@/components/DataProvider";
import { RECIPE_CATEGORIES } from "@/lib/constants";
import { madeSummary, normalizeCategories, sortByFamilyFavorites, timesEaten } from "@/lib/eaten";

export default function RecipeBookPage() {
  const { ready, recipes, eatenLog } = useAppData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("name"); // name | favorites
  const [tonightOpen, setTonightOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = recipes.filter((r) => {
      const cats = normalizeCategories(r);
      if (category !== "all" && !cats.includes(category)) return false;
      if (!q) return true;
      const tags = (r.tags || []).join(" ");
      const hay = `${r.title} ${cats.join(" ")} ${tags} ${r.prepNotes || ""}`.toLowerCase();
      return hay.includes(q);
    });
    if (sort === "favorites") list = sortByFamilyFavorites(list, eatenLog);
    else list = list.slice().sort((a, b) => String(a.title).localeCompare(String(b.title)));
    return list;
  }, [recipes, query, category, sort, eatenLog]);

  if (!ready) return <LoadingScreen />;

  return (
    <AppShell>
      <HomeHero />
      <TonightCard onOpen={() => setTonightOpen(true)} />

      <h1 className="section-title">Recipe Book</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
        Your saved recipes — search, open, or add a new one.
      </p>

      <div
        className="chip-row"
        style={{ marginBottom: 14 }}
        role="listbox"
        aria-label="Recipe categories"
      >
        <button
          type="button"
          className={`chip ${category === "all" ? "active" : ""}`}
          style={{ minHeight: 48, fontSize: "0.85rem", padding: "10px 14px" }}
          onClick={() => setCategory("all")}
        >
          All
        </button>
        {RECIPE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`chip ${category === c.id ? "active" : ""}`}
            style={{ minHeight: 48, fontSize: "0.85rem", padding: "10px 14px" }}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="recipe-search">Search</label>
        <input
          id="recipe-search"
          type="search"
          enterKeyHint="search"
          placeholder="Search recipes or tags"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </div>

      <div className="chip-row" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className={`chip ${sort === "name" ? "active" : ""}`}
          onClick={() => setSort("name")}
        >
          A–Z
        </button>
        <button
          type="button"
          className={`chip ${sort === "favorites" ? "active" : ""}`}
          onClick={() => setSort("favorites")}
        >
          Family Favorites
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ margin: 0 }}>No recipes match. Try another search or add one.</p>
        </div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
          {filtered.map((recipe) => {
            const cats = normalizeCategories(recipe);
            const summary = madeSummary(eatenLog, recipe.id);
            return (
              <li key={recipe.id}>
                <Link
                  href={`/recipes/${recipe.id}`}
                  className="card"
                  style={{ display: "block", padding: 0, color: "inherit" }}
                >
                  {recipe.photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={recipe.photoDataUrl}
                      alt=""
                      className="recipe-photo"
                      style={{ borderRadius: "12px 12px 0 0" }}
                    />
                  ) : null}
                  <div style={{ padding: 14 }}>
                    <div
                      style={{
                        fontFamily: "var(--font-libre-bodoni), Georgia, serif",
                        fontSize: "1.25rem",
                        color: "var(--accent)",
                      }}
                    >
                      {recipe.title}
                    </div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      {cats
                        .map((id) => RECIPE_CATEGORIES.find((c) => c.id === id)?.label || id)
                        .join(" · ")}
                      {recipe.servings ? ` · ${recipe.servings} servings` : ""}
                      {timesEaten(eatenLog, recipe.id)
                        ? ` · ×${timesEaten(eatenLog, recipe.id)}`
                        : ""}
                      {recipe.isSample ? " · sample" : ""}
                    </div>
                    {summary ? (
                      <div className="muted" style={{ marginTop: 4, fontSize: "0.85rem" }}>
                        {summary}
                      </div>
                    ) : null}
                    {(recipe.tags || []).length > 0 ? (
                      <div className="muted" style={{ marginTop: 4, fontSize: "0.8rem" }}>
                        {(recipe.tags || []).map((t) => `#${t}`).join(" ")}
                      </div>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p style={{ marginTop: 20, marginBottom: 8 }}>
        <Link href="/settings" className="muted">
          Settings &amp; backup
        </Link>
      </p>

      <div style={{ height: 72 }} aria-hidden />
      <div className="sticky-action">
        <div className="sticky-action-inner">
          <Link
            href="/recipes/new"
            className="btn btn-accent btn-block"
            style={{ textAlign: "center" }}
          >
            Add recipe
          </Link>
        </div>
      </div>

      <TonightSheet open={tonightOpen} onClose={() => setTonightOpen(false)} />
    </AppShell>
  );
}

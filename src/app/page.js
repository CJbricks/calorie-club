/**
 * page.js
 * Home route = Recipe Book. Lists saved recipes with search and category
 * chips; sticky "Add recipe" sits in thumb reach at the bottom.
 */

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { HomeHero } from "@/components/HomeHero";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAppData } from "@/components/DataProvider";
import { RECIPE_CATEGORIES } from "@/lib/constants";

export default function RecipeBookPage() {
  const { ready, recipes } = useAppData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes
      .filter((r) => (category === "all" ? true : r.category === category))
      .filter((r) => {
        if (!q) return true;
        const hay = `${r.title} ${r.category} ${r.prepNotes || ""}`.toLowerCase();
        return hay.includes(q);
      })
      .slice()
      .sort((a, b) => String(a.title).localeCompare(String(b.title)));
  }, [recipes, query, category]);

  if (!ready) return <LoadingScreen />;

  return (
    <AppShell>
      <HomeHero />
      <h1 className="section-title">Recipe Book</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
        Your saved recipes — search, open, or add a new one.
      </p>

      <div className="field">
        <label htmlFor="recipe-search">Search</label>
        <input
          id="recipe-search"
          type="search"
          enterKeyHint="search"
          placeholder="Search recipes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </div>

      <div className="chip-row" style={{ marginBottom: 16 }} role="listbox" aria-label="Category">
        <button
          type="button"
          className={`chip ${category === "all" ? "active" : ""}`}
          onClick={() => setCategory("all")}
        >
          All
        </button>
        {RECIPE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`chip ${category === c.id ? "active" : ""}`}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ margin: 0 }}>No recipes match. Try another search or add one.</p>
        </div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
          {filtered.map((recipe) => (
            <li key={recipe.id}>
              <Link
                href={`/recipes/${recipe.id}`}
                className="card"
                style={{ display: "block", padding: 0, color: "inherit" }}
              >
                {recipe.photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={recipe.photoDataUrl} alt="" className="recipe-photo" style={{ borderRadius: "12px 12px 0 0" }} />
                ) : null}
                <div style={{ padding: 14 }}>
                  <div style={{ fontFamily: "var(--font-libre-bodoni), Georgia, serif", fontSize: "1.25rem", color: "var(--accent)" }}>
                    {recipe.title}
                  </div>
                  <div className="muted" style={{ marginTop: 4, textTransform: "capitalize" }}>
                    {recipe.category}
                    {recipe.servings ? ` · ${recipe.servings} servings` : ""}
                    {recipe.caloriesPerServing ? ` · ${recipe.caloriesPerServing} cal` : ""}
                    {recipe.isSample ? " · sample" : ""}
                  </div>
                </div>
              </Link>
            </li>
          ))}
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
          <Link href="/recipes/new" className="btn btn-accent btn-block" style={{ textAlign: "center" }}>
            Add recipe
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

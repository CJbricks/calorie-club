/**
 * TonightPicker.js
 * "What do we eat tonight?" flow: Family Favorite suggestions or a short
 * Try Something New quiz that opens recipe-site searches and can save a
 * recipe from a pasted link. Presented as a bottom sheet for thumbs.
 */

"use client";

import { useMemo, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { useAppData } from "@/components/DataProvider";
import { CUISINE_VIBES, RECIPE_CATEGORIES, TIME_OPTIONS } from "@/lib/constants";
import { todayKey } from "@/lib/dates";
import { suggestFamilyFavorites } from "@/lib/eaten";
import { makeEntryId } from "@/lib/plan";
import { createEmptyRecipe } from "@/lib/storage";
import {
  buildRecipeSearchLinks,
  buildSearchQuery,
  describeQuizAnswers,
} from "@/lib/tonight";

const PROTEIN_CHIPS = ["Chicken", "Beef", "Pork", "Fish", "Beans", "Tofu", "Veggies", "Eggs"];

export function TonightCard({ onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card"
      style={{
        width: "100%",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        padding: 16,
        marginBottom: 16,
        background: "linear-gradient(135deg, #2E2C2C 0%, #4A3F35 100%)",
        color: "#FAF3DE",
        border: "none",
        cursor: "pointer",
        minHeight: 88,
      }}
    >
      <div
        style={{
          fontFamily: "var(--font-libre-bodoni), Georgia, serif",
          fontSize: "1.45rem",
          color: "#FAF3DE",
        }}
      >
        What do we eat tonight?
      </div>
      <div style={{ marginTop: 6, opacity: 0.9, fontSize: "0.95rem" }}>
        Tap to try
      </div>
    </button>
  );
}

export function TonightSheet({ open, onClose }) {
  const { recipes, eatenLog, upsertMealEntry, upsertRecipe } = useAppData();
  const [mode, setMode] = useState(null); // null | favorite | new
  const [excludeIds, setExcludeIds] = useState([]);
  const [quizStep, setQuizStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [status, setStatus] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkCategory, setLinkCategory] = useState("dinner");

  const weekday = new Date().getDay();
  const suggestions = useMemo(
    () =>
      suggestFamilyFavorites(recipes, eatenLog, {
        weekday,
        limit: 3,
        cooldownDays: 3,
        today: todayKey(),
        excludeIds,
      }),
    [recipes, eatenLog, weekday, excludeIds],
  );

  const query = useMemo(() => buildSearchQuery(answers), [answers]);
  const links = useMemo(() => buildRecipeSearchLinks(query), [query]);

  function reset() {
    setMode(null);
    setExcludeIds([]);
    setQuizStep(0);
    setAnswers({});
    setStatus("");
    setLinkTitle("");
    setLinkUrl("");
    setLinkCategory("dinner");
  }

  function handleClose() {
    reset();
    onClose?.();
  }

  async function addTonight(recipe) {
    await upsertMealEntry({
      id: makeEntryId(),
      date: todayKey(),
      mealSlot: "dinner",
      recipeId: recipe.id,
      servings: recipe.servings || 4,
    });
    setStatus(`Added “${recipe.title}” to tonight’s dinner.`);
  }

  async function saveFromLink() {
    const title = linkTitle.trim();
    const url = linkUrl.trim();
    if (!title || !url) {
      setStatus("Add a title and a link.");
      return;
    }
    try {
      // Basic URL check without fetching.
      const parsed = new URL(url);
      if (!parsed.protocol.startsWith("http")) throw new Error("bad protocol");
    } catch {
      setStatus("That link does not look like a valid URL.");
      return;
    }
    const recipe = {
      ...createEmptyRecipe(),
      title,
      sourceUrl: url,
      categories: [linkCategory],
      ingredients: [],
      steps: [],
      prepNotes: `Saved from link. Full import coming later.\n${url}`,
    };
    // keep id from createEmptyRecipe
    await upsertRecipe(recipe);
    setStatus(`Saved “${title}” to Recipe Book.`);
    setLinkTitle("");
    setLinkUrl("");
  }

  const quizScreens = [
    {
      key: "category",
      title: "What kind of meal?",
      body: (
        <div style={{ display: "grid", gap: 8 }}>
          {RECIPE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`btn btn-block ${answers.category === c.id ? "btn-accent" : "btn-ghost"}`}
              onClick={() => {
                setAnswers((a) => ({ ...a, category: c.id }));
                setQuizStep(1);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      ),
    },
    {
      key: "time",
      title: "How much time?",
      body: (
        <div style={{ display: "grid", gap: 8 }}>
          {TIME_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn btn-block ${answers.time === t.id ? "btn-accent" : "btn-ghost"}`}
              onClick={() => {
                setAnswers((a) => ({ ...a, time: t.id }));
                setQuizStep(2);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      ),
    },
    {
      key: "protein",
      title: "Main protein or veggie?",
      body: (
        <>
          <div className="chip-row" style={{ marginBottom: 12 }}>
            {PROTEIN_CHIPS.map((p) => (
              <button
                key={p}
                type="button"
                className={`chip ${answers.protein === p ? "active" : ""}`}
                onClick={() => setAnswers((a) => ({ ...a, protein: p }))}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="protein-other">Or type one</label>
            <input
              id="protein-other"
              value={answers.protein || ""}
              onChange={(e) => setAnswers((a) => ({ ...a, protein: e.target.value }))}
              placeholder="e.g. shrimp"
            />
          </div>
          <button
            type="button"
            className="btn btn-accent btn-block"
            onClick={() => setQuizStep(3)}
          >
            Next
          </button>
        </>
      ),
    },
    {
      key: "vibe",
      title: "Cuisine / vibe?",
      body: (
        <div style={{ display: "grid", gap: 8 }}>
          {CUISINE_VIBES.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`btn btn-block ${answers.vibe === v.id ? "btn-accent" : "btn-ghost"}`}
              onClick={() => {
                setAnswers((a) => ({ ...a, vibe: v.id }));
                setQuizStep(4);
              }}
            >
              {v.label}
            </button>
          ))}
        </div>
      ),
    },
    {
      key: "useAvoid",
      title: "Use up or avoid?",
      body: (
        <>
          <div className="field">
            <label htmlFor="use-up">Ingredients to use up (optional)</label>
            <input
              id="use-up"
              value={answers.useUp || ""}
              onChange={(e) => setAnswers((a) => ({ ...a, useUp: e.target.value }))}
              placeholder="spinach, cheese"
            />
          </div>
          <div className="field">
            <label htmlFor="avoid">Avoid (optional)</label>
            <input
              id="avoid"
              value={answers.avoid || ""}
              onChange={(e) => setAnswers((a) => ({ ...a, avoid: e.target.value }))}
              placeholder="cilantro, mushrooms"
            />
          </div>
          <button
            type="button"
            className="btn btn-accent btn-block"
            onClick={() => setQuizStep(5)}
          >
            Show recipe ideas
          </button>
        </>
      ),
    },
    {
      key: "results",
      title: "Search the web",
      body: (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            {describeQuizAnswers(answers)}
          </p>
          <p style={{ fontSize: "0.9rem", marginTop: 0 }}>
            Query: <strong>{query}</strong>
          </p>
          <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
            {links.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-block"
                style={{ textAlign: "center" }}
              >
                {link.label}
              </a>
            ))}
          </div>

          <h3 className="section-title" style={{ fontSize: "1.2rem" }}>
            Save a recipe from a link
          </h3>
          <p className="muted" style={{ marginTop: 0 }}>
            Paste a URL + title for now. Auto-importing ingredients comes later.
          </p>
          <div className="field">
            <label htmlFor="link-title">Title</label>
            <input
              id="link-title"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Recipe name"
            />
          </div>
          <div className="field">
            <label htmlFor="link-url">Recipe URL</label>
            <input
              id="link-url"
              type="url"
              inputMode="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://"
            />
          </div>
          <div className="field">
            <label htmlFor="link-cat">Category</label>
            <select
              id="link-cat"
              value={linkCategory}
              onChange={(e) => setLinkCategory(e.target.value)}
            >
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn btn-accent btn-block" onClick={saveFromLink}>
            Save to Recipe Book
          </button>
        </>
      ),
    },
  ];

  return (
    <BottomSheet
      open={open}
      title="What do we eat tonight?"
      onClose={handleClose}
    >
      {status ? (
        <p className="card" style={{ padding: 12, marginBottom: 12 }} role="status">
          {status}
        </p>
      ) : null}

      {!mode ? (
        <div style={{ display: "grid", gap: 10 }}>
          <button type="button" className="btn btn-accent btn-block" onClick={() => setMode("favorite")}>
            Family Favorite
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setMode("new")}>
            Try Something New
          </button>
        </div>
      ) : null}

      {mode === "favorite" ? (
        <div>
          <p className="muted">
            Picks based on what you often eat on{" "}
            {new Date().toLocaleDateString(undefined, { weekday: "long" })}s.
          </p>
          {suggestions.length === 0 ? (
            <p>No favorites yet — cook a few recipes and they will show up here.</p>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {suggestions.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  className="btn btn-ghost btn-block"
                  style={{ textAlign: "left", justifyContent: "flex-start" }}
                  onClick={() => addTonight(recipe)}
                >
                  {recipe.title}
                </button>
              ))}
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() =>
                setExcludeIds((ids) => [...ids, ...suggestions.map((s) => s.id)])
              }
            >
              Reshuffle
            </button>
            <button type="button" className="btn btn-block" onClick={() => setMode(null)}>
              Back
            </button>
          </div>
        </div>
      ) : null}

      {mode === "new" ? (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <button type="button" className="btn btn-ghost" style={{ minHeight: 44 }} onClick={() => {
              if (quizStep === 0) setMode(null);
              else setQuizStep((s) => Math.max(0, s - 1));
            }}>
              Back
            </button>
            <span className="muted" style={{ alignSelf: "center", fontSize: "0.8rem" }}>
              {quizStep + 1} / {quizScreens.length}
            </span>
          </div>
          <h3 style={{ marginTop: 0 }}>{quizScreens[quizStep].title}</h3>
          {quizScreens[quizStep].body}
        </div>
      ) : null}

      </BottomSheet>
  );
}

/**
 * plan/page.js
 * Meal Plan screen: week view by default (month toggle), tap a day to
 * add/remove recipes via a bottom sheet, and a folded-in "this week's
 * dinners + prep ahead" section. Shopping list is one tap away for the
 * visible week/range.
 */

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { BottomSheet } from "@/components/BottomSheet";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageHero } from "@/components/PageHero";
import { TonightCard, TonightSheet } from "@/components/TonightPicker";
import { useAppData } from "@/components/DataProvider";
import { MEAL_SLOTS } from "@/lib/constants";
import {
  addDays,
  friendlyDate,
  fromDateKey,
  monthGrid,
  todayKey,
  toDateKey,
  weekKeys,
  weekdayShort,
} from "@/lib/dates";
import { dinnersForWeek, entriesForDay, makeEntryId, prepNotesForWeek } from "@/lib/plan";

export default function MealPlanPage() {
  const {
    ready,
    recipes,
    mealEntries,
    upsertMealEntry,
    removeMealEntry,
    updateShopping,
    resetMealPlan,
  } = useAppData();
  const [anchor, setAnchor] = useState(todayKey());
  const [view, setView] = useState("week"); // week | month
  const [selectedDay, setSelectedDay] = useState(todayKey());
  const [sheetOpen, setSheetOpen] = useState(false);
  const [slot, setSlot] = useState("dinner");
  const [recipeId, setRecipeId] = useState("");
  const [tonightOpen, setTonightOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const week = useMemo(() => weekKeys(anchor), [anchor]);
  const monthDate = fromDateKey(anchor);
  const grid = useMemo(
    () => monthGrid(monthDate.getFullYear(), monthDate.getMonth()),
    [monthDate],
  );

  const dinners = useMemo(
    () => dinnersForWeek(mealEntries, recipes, anchor),
    [mealEntries, recipes, anchor],
  );
  const prepNotes = useMemo(
    () => prepNotesForWeek(mealEntries, recipes, anchor),
    [mealEntries, recipes, anchor],
  );

  const dayEntries = useMemo(
    () => entriesForDay(mealEntries, selectedDay),
    [mealEntries, selectedDay],
  );

  const recipeMap = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes],
  );

  if (!ready) return <LoadingScreen />;

  function openDay(key) {
    setSelectedDay(key);
    setAnchor(key);
    setSheetOpen(true);
    setRecipeId(recipes[0]?.id || "");
  }

  async function addToDay() {
    if (!recipeId) return;
    const recipe = recipeMap[recipeId];
    await upsertMealEntry({
      id: makeEntryId(),
      date: selectedDay,
      mealSlot: slot,
      recipeId,
      servings: recipe?.servings || 4,
    });
  }

  async function goToShoppingForWeek() {
    await updateShopping({
      rangeStart: week[0],
      rangeEnd: week[6],
    });
  }

  async function runReset({ clearSampleRecipes }) {
    if (resetBusy) return;
    setResetBusy(true);
    try {
      await resetMealPlan({ clearSampleRecipes });
      setResetOpen(false);
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <AppShell>
      <PageHero
        title="Meal Plan"
        subtitle="The week ahead, one dinner at a time."
        imageSrc="/carousel-blurry.jpg"
        imageAlt="Blurry supermarket interior with bright lights and shelves"
        objectPosition="50% 45%"
        priority
      />

      <TonightCard onOpen={() => setTonightOpen(true)} />

      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "flex-start", gap: 8, marginBottom: 4 }}>
        <div className="chip-row">
          <button
            type="button"
            className={`chip ${view === "week" ? "active" : ""}`}
            onClick={() => setView("week")}
          >
            Week
          </button>
          <button
            type="button"
            className={`chip ${view === "month" ? "active" : ""}`}
            onClick={() => setView("month")}
          >
            Month
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() =>
            setAnchor(view === "week" ? addDays(week[0], -7) : toDateKey(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1)))
          }
        >
          ← Prev
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() => setAnchor(todayKey())}
        >
          Today
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() =>
            setAnchor(view === "week" ? addDays(week[0], 7) : toDateKey(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1)))
          }
        >
          Next →
        </button>
      </div>

      {view === "week" ? (
        <div style={{ display: "grid", gap: 8, marginBottom: 20 }}>
          {week.map((key) => {
            const entries = entriesForDay(mealEntries, key);
            const isToday = key === todayKey();
            return (
              <button
                key={key}
                type="button"
                onClick={() => openDay(key)}
                className="card"
                style={{
                  textAlign: "left",
                  padding: 14,
                  minHeight: 72,
                  borderColor: isToday ? "var(--accent)" : undefined,
                  borderWidth: isToday ? 2 : 1,
                  cursor: "pointer",
                  width: "100%",
                  background: "#fff",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{friendlyDate(key)}</strong>
                  <span className="muted">{entries.length ? `${entries.length} planned` : "Add"}</span>
                </div>
                <div style={{ marginTop: 6 }}>
                  {entries.length === 0 ? (
                    <span className="muted">Nothing planned yet</span>
                  ) : (
                    entries.map((e) => (
                      <div key={e.id} style={{ fontSize: "0.95rem" }}>
                        <span style={{ textTransform: "capitalize", color: "var(--accent)" }}>
                          {e.mealSlot}
                        </span>
                        {": "}
                        {recipeMap[e.recipeId]?.title || "Recipe"}
                      </div>
                    ))
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <p style={{ fontFamily: "var(--font-libre-bodoni), Georgia, serif", color: "var(--accent)", fontSize: "1.25rem" }}>
            {monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </p>
          <div className="calendar-grid" style={{ marginBottom: 8 }}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} style={{ textAlign: "center", fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.06em" }}>
                {d}
              </div>
            ))}
          </div>
          {grid.map((weekRow) => (
            <div key={weekRow[0]} className="calendar-grid" style={{ marginBottom: 6 }}>
              {weekRow.map((key) => {
                const inMonth = fromDateKey(key).getMonth() === monthDate.getMonth();
                const count = entriesForDay(mealEntries, key).length;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`day-cell ${inMonth ? "" : "outside"} ${key === todayKey() ? "today" : ""} ${key === selectedDay ? "selected" : ""}`}
                    onClick={() => openDay(key)}
                  >
                    <div>{fromDateKey(key).getDate()}</div>
                    {count > 0 ? <div className="day-dot" /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </>
      )}

      <div className="card" style={{ padding: 14, marginBottom: 16, background: "var(--charcoal)", color: "var(--cream)", borderRadius: 12 }}>
        <h2 style={{ fontFamily: "var(--font-libre-bodoni), Georgia, serif", color: "var(--cream)", fontSize: "1.35rem", margin: "0 0 8px" }}>
          This week&apos;s dinners
        </h2>
        {dinners.length === 0 ? (
          <p style={{ margin: 0, opacity: 0.85 }}>No dinners planned this week yet.</p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {dinners.map(({ date, recipe, entry }) => (
              <li key={entry.id} style={{ marginBottom: 8 }}>
                <strong>{weekdayShort(date)}</strong>
                {": "}
                {recipe?.title || "Recipe"}
              </li>
            ))}
          </ul>
        )}
        {prepNotes.length > 0 ? (
          <div style={{ marginTop: 14, borderTop: "1px solid rgba(250,243,222,0.2)", paddingTop: 12 }}>
            <div style={{ fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: "0.75rem", marginBottom: 8 }}>
              Prep ahead
            </div>
            {prepNotes.map((n) => (
              <div key={n.recipeId} style={{ marginBottom: 10 }}>
                <div style={{ color: "#EB4622", fontWeight: 700 }}>{n.title}</div>
                <div style={{ whiteSpace: "pre-wrap", opacity: 0.95 }}>{n.prepNotes}</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <Link
        href="/shopping"
        className="btn btn-accent btn-block"
        style={{ textAlign: "center", marginBottom: 12 }}
        onClick={goToShoppingForWeek}
      >
        Create Shopping List
      </Link>
      <p className="muted" style={{ textAlign: "center", marginTop: 0 }}>
        Uses this week ({friendlyDate(week[0])} – {friendlyDate(week[6])}).
      </p>

      <div style={{ marginTop: 28, marginBottom: 8, textAlign: "center" }}>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ minHeight: 44, padding: "8px 14px", fontSize: "0.9rem" }}
          onClick={() => setResetOpen(true)}
        >
          Reset meal plan
        </button>
        <p className="muted" style={{ marginTop: 6, marginBottom: 0, fontSize: "0.85rem" }}>
          Clear the starter plan, or the plan and sample recipes.
        </p>
      </div>

      <TonightSheet open={tonightOpen} onClose={() => setTonightOpen(false)} />

      <BottomSheet
        open={resetOpen}
        title="Reset meal plan?"
        onClose={() => {
          if (!resetBusy) setResetOpen(false);
        }}
      >
        <p style={{ marginTop: 0 }}>
          This clears dinners on the calendar and plan items on your shopping list.
          Recipes you added or imported stay put.
        </p>
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            disabled={resetBusy}
            onClick={() => runReset({ clearSampleRecipes: false })}
          >
            Clear meal plan only
          </button>
          <button
            type="button"
            className="btn btn-danger btn-block"
            disabled={resetBusy}
            onClick={() => runReset({ clearSampleRecipes: true })}
          >
            Clear plan and sample recipes
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            disabled={resetBusy}
            onClick={() => setResetOpen(false)}
          >
            Cancel
          </button>
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheetOpen}
        title={friendlyDate(selectedDay)}
        onClose={() => setSheetOpen(false)}
      >
        {dayEntries.length > 0 ? (
          <div style={{ marginBottom: 16 }}>
            {dayEntries.map((e) => (
              <div
                key={e.id}
                className="card"
                style={{ padding: 12, marginBottom: 8, display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}
              >
                <div>
                  <div style={{ textTransform: "capitalize", color: "var(--accent)", fontWeight: 700, fontSize: "0.8rem" }}>
                    {e.mealSlot}
                  </div>
                  <div>{recipeMap[e.recipeId]?.title || "Recipe"}</div>
                </div>
                <button type="button" className="btn btn-danger" style={{ minHeight: 44, padding: "8px 12px" }} onClick={() => removeMealEntry(e.id)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Nothing on this day yet.</p>
        )}

        <h3 style={{ marginBottom: 8 }}>Add to this day</h3>
        <div className="field">
          <label htmlFor="slot">Meal</label>
          <select id="slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
            {MEAL_SLOTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="recipe">Recipe</label>
          <select id="recipe" value={recipeId} onChange={(e) => setRecipeId(e.target.value)}>
            {recipes.length === 0 ? <option value="">No recipes yet</option> : null}
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn-accent btn-block" disabled={!recipeId} onClick={addToDay}>
          Add to plan
        </button>
      </BottomSheet>
    </AppShell>
  );
}

/**
 * eaten.js
 * Helpers for the "we made this" usage log: count times eaten, find the
 * last date, auto-log past meal-plan entries once, and rank family
 * favorites (especially by day-of-week).
 */

import { addDays, fromDateKey, todayKey } from "@/lib/dates";

/**
 * Normalize recipe categories to the four main ids (multi-select).
 * Also migrates legacy single `category` / old "dessert" / "side" values.
 */
export function normalizeCategories(recipe) {
  const allowed = new Set(["breakfast", "dinner", "desserts", "quick"]);
  const raw = [];
  if (Array.isArray(recipe?.categories)) raw.push(...recipe.categories);
  if (recipe?.category) raw.push(recipe.category);
  const mapped = raw.map((c) => {
    if (c === "dessert") return "desserts";
    if (c === "side" || c === "lunch" || c === "snack" || c === "other") return "dinner";
    return c;
  });
  const unique = [...new Set(mapped.filter((c) => allowed.has(c)))];
  return unique.length ? unique : ["dinner"];
}

/** Entries in the eaten log for one recipe, newest first. */
export function logsForRecipe(eatenLog, recipeId) {
  return (eatenLog || [])
    .filter((e) => e.recipeId === recipeId)
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function timesEaten(eatenLog, recipeId) {
  return logsForRecipe(eatenLog, recipeId).length;
}

export function lastEatenDate(eatenLog, recipeId) {
  return logsForRecipe(eatenLog, recipeId)[0]?.date || null;
}

/**
 * Friendly line like "Made 12 times, last on Nov 30".
 * Returns "" when never eaten.
 */
export function madeSummary(eatenLog, recipeId, now = new Date()) {
  const logs = logsForRecipe(eatenLog, recipeId);
  if (logs.length === 0) return "";
  const last = fromDateKey(logs[0].date);
  const lastLabel = last.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: last.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
  const n = logs.length;
  return `Made ${n} time${n === 1 ? "" : "s"}, last on ${lastLabel}`;
}

/** Sort recipes by how often they've been eaten (desc), then title. */
export function sortByFamilyFavorites(recipes, eatenLog) {
  return (recipes || [])
    .slice()
    .sort((a, b) => {
      const diff = timesEaten(eatenLog, b.id) - timesEaten(eatenLog, a.id);
      if (diff !== 0) return diff;
      return String(a.title).localeCompare(String(b.title));
    });
}

/**
 * Suggest up to `limit` family favorites for a given weekday.
 * Prefers recipes often eaten on that weekday, then overall frequency,
 * skipping anything eaten in the last `cooldownDays` days.
 */
export function suggestFamilyFavorites(recipes, eatenLog, options = {}) {
  const {
    weekday = new Date().getDay(), // 0 Sun .. 6 Sat
    limit = 3,
    cooldownDays = 3,
    today = todayKey(),
    excludeIds = [],
  } = options;
  const excluded = new Set(excludeIds);
  const cooldownStart = addDays(today, -cooldownDays);

  const scored = (recipes || [])
    .filter((r) => !excluded.has(r.id))
    .map((recipe) => {
      const logs = logsForRecipe(eatenLog, recipe.id);
      const recent = logs.some((l) => l.date > cooldownStart && l.date <= today);
      if (recent) return null;
      const weekdayHits = logs.filter((l) => fromDateKey(l.date).getDay() === weekday).length;
      const total = logs.length;
      // Weekday affinity first, then overall frequency as a tie-breaker.
      const score = weekdayHits * 10 + total;
      return { recipe, score, weekdayHits, total };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || String(a.recipe.title).localeCompare(String(b.recipe.title)));

  // If everything was cooled down, fall back to overall favorites ignoring cooldown.
  const pool =
    scored.length > 0
      ? scored
      : (recipes || [])
          .filter((r) => !excluded.has(r.id))
          .map((recipe) => ({
            recipe,
            score: timesEaten(eatenLog, recipe.id),
            weekdayHits: 0,
            total: timesEaten(eatenLog, recipe.id),
          }))
          .sort((a, b) => b.score - a.score);

  return pool.slice(0, limit).map((row) => row.recipe);
}

/**
 * Find meal-plan entries dated before today that are not yet in the eaten
 * log, and return new log rows to append (auto-log once).
 */
export function pendingAutoLogs(mealEntries, eatenLog, today = todayKey()) {
  const existing = new Set(
    (eatenLog || []).map((e) => `${e.recipeId}|${e.date}|${e.mealSlot || ""}`),
  );
  const pending = [];
  for (const entry of mealEntries || []) {
    if (!entry?.recipeId || !entry?.date) continue;
    if (entry.date >= today) continue; // only past days
    const key = `${entry.recipeId}|${entry.date}|${entry.mealSlot || ""}`;
    if (existing.has(key)) continue;
    pending.push({
      id: `eaten-auto-${entry.id || key}`,
      recipeId: entry.recipeId,
      date: entry.date,
      mealSlot: entry.mealSlot || "dinner",
      source: "plan-auto",
      planEntryId: entry.id,
    });
    existing.add(key);
  }
  return pending;
}

/** Remove an auto (or manual) log matching recipe+date+slot. */
export function withoutEatenLog(eatenLog, { recipeId, date, mealSlot }) {
  return (eatenLog || []).filter(
    (e) =>
      !(e.recipeId === recipeId && e.date === date && (e.mealSlot || "") === (mealSlot || "")),
  );
}

export function makeEatenId() {
  return `eaten-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

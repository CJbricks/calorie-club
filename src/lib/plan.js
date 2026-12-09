/**
 * plan.js
 * Meal-plan math: filter entries by date range, build this week's dinner
 * schedule, and attach prep notes from the linked recipes.
 */

import { dateRangeKeys, isInRange, weekKeys } from "@/lib/dates";
import { MEAL_SLOTS } from "@/lib/constants";

/**
 * Entries whose date falls inside [startKey, endKey] inclusive.
 */
export function entriesInRange(entries, startKey, endKey) {
  return (entries || []).filter((e) => isInRange(e.date, startKey, endKey));
}

/**
 * Entries for an exact date key, sorted by meal-slot order.
 */
export function entriesForDay(entries, dateKey) {
  const order = Object.fromEntries(MEAL_SLOTS.map((s, i) => [s.id, i]));
  return (entries || [])
    .filter((e) => e.date === dateKey)
    .slice()
    .sort((a, b) => (order[a.mealSlot] ?? 99) - (order[b.mealSlot] ?? 99));
}

/**
 * Dinner schedule for the week containing anchorKey.
 * Returns [{ date, entry, recipe }] for each dinner slot that has a plan.
 */
export function dinnersForWeek(entries, recipes, anchorKey) {
  const recipeMap = Array.isArray(recipes)
    ? Object.fromEntries(recipes.map((r) => [r.id, r]))
    : recipes || {};
  const week = weekKeys(anchorKey);
  const dinners = [];
  for (const date of week) {
    const dayEntries = (entries || []).filter(
      (e) => e.date === date && e.mealSlot === "dinner",
    );
    for (const entry of dayEntries) {
      dinners.push({
        date,
        entry,
        recipe: recipeMap[entry.recipeId] || null,
      });
    }
  }
  return dinners;
}

/**
 * Prep-ahead notes pulled from dinner recipes for the week.
 * Dedupes by recipe id so the same dish planned twice only lists once.
 */
export function prepNotesForWeek(entries, recipes, anchorKey) {
  const dinners = dinnersForWeek(entries, recipes, anchorKey);
  const seen = new Set();
  const notes = [];
  for (const { date, recipe, entry } of dinners) {
    if (!recipe || seen.has(recipe.id)) continue;
    seen.add(recipe.id);
    const text = String(recipe.prepNotes || "").trim();
    if (!text) continue;
    notes.push({
      recipeId: recipe.id,
      title: recipe.title,
      date,
      mealSlot: entry.mealSlot,
      prepNotes: text,
    });
  }
  return notes;
}

/**
 * Count how many meal slots are filled per day in a range.
 * Useful for calendar dots.
 */
export function dayMealCounts(entries, startKey, endKey) {
  const keys = dateRangeKeys(startKey, endKey);
  const counts = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const e of entries || []) {
    if (counts[e.date] !== undefined) counts[e.date] += 1;
  }
  return counts;
}

/** Create a stable-ish id for a new meal entry. */
export function makeEntryId() {
  return `meal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

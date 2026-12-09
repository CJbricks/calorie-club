/**
 * cloudMap.js
 * Map between the IndexedDB app document shape and Supabase table rows.
 * Pure functions — safe to unit test without a live database.
 */

import { DATA_VERSION } from "@/lib/constants";
import { normalizeCategories } from "@/lib/eaten";
import { isSampleRecipe } from "@/lib/seed";

function emptyShopping() {
  return {
    checkedKeys: [],
    manualItems: [],
    sectionOverrides: {},
    rangeStart: "",
    rangeEnd: "",
    savedLists: [],
    suppressPlanItems: false,
  };
}

function normalizeOvenTempUnit(unit) {
  const u = String(unit || "").trim().toUpperCase();
  return u === "C" ? "C" : "F";
}

function normalizeOvenTemp(temp) {
  if (temp === "" || temp == null) return "";
  const n = Number(temp);
  return Number.isFinite(n) ? String(n) : "";
}

/** App recipe → DB row. */
export function recipeToRow(recipe, householdId) {
  const categories = normalizeCategories(recipe);
  return {
    id: recipe.id,
    household_id: householdId,
    title: String(recipe.title || ""),
    categories,
    tags: Array.isArray(recipe.tags) ? recipe.tags : [],
    source_url: String(recipe.sourceUrl || ""),
    // sourceName is additive (PR #6 import-from-link); blank when absent.
    source_name: String(recipe.sourceName || ""),
    // book / page are optional cookbook citations (photo import).
    book: String(recipe.book || ""),
    page: String(recipe.page || ""),
    servings: recipe.servings == null || recipe.servings === "" ? null : Number(recipe.servings),
    prep_minutes: Number(recipe.prepMinutes) || 0,
    cook_minutes: Number(recipe.cookMinutes) || 0,
    // ovenTemp is optional; store as text so blank stays blank across sync.
    oven_temp: normalizeOvenTemp(recipe.ovenTemp),
    oven_temp_unit: normalizeOvenTempUnit(recipe.ovenTempUnit),
    calories_per_serving:
      recipe.caloriesPerServing == null ? "" : String(recipe.caloriesPerServing),
    photo_data_url: String(recipe.photoDataUrl || ""),
    prep_notes: String(recipe.prepNotes || ""),
    ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
    steps: Array.isArray(recipe.steps) ? recipe.steps : [],
    is_favorite: Boolean(recipe.isFavorite),
    is_sample: isSampleRecipe(recipe),
    created_at: recipe.createdAt || new Date().toISOString(),
    updated_at: recipe.updatedAt || new Date().toISOString(),
  };
}

/** DB row → app recipe. */
export function rowToRecipe(row) {
  if (!row) return null;
  const ovenTempRaw = normalizeOvenTemp(row.oven_temp);
  const mapped = {
    id: row.id,
    title: row.title || "",
    categories: normalizeCategories({ categories: row.categories }),
    tags: Array.isArray(row.tags) ? row.tags : [],
    sourceUrl: row.source_url || "",
    sourceName: row.source_name || "",
    book: row.book || "",
    page: row.page || "",
    servings: row.servings == null ? "" : Number(row.servings),
    prepMinutes: Number(row.prep_minutes) || 0,
    cookMinutes: Number(row.cook_minutes) || 0,
    ovenTemp: ovenTempRaw === "" ? "" : Number(ovenTempRaw),
    ovenTempUnit: normalizeOvenTempUnit(row.oven_temp_unit),
    caloriesPerServing: row.calories_per_serving ?? "",
    photoDataUrl: row.photo_data_url || "",
    prepNotes: row.prep_notes || "",
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    steps: Array.isArray(row.steps) ? row.steps : [],
    isFavorite: Boolean(row.is_favorite),
    isSample: Boolean(row.is_sample),
    createdAt: row.created_at || "",
    updatedAt: row.updated_at || "",
  };
  return {
    ...mapped,
    // Known starter ids stay marked even if an older row lacked is_sample.
    isSample: isSampleRecipe(mapped),
  };
}

export function mealEntryToRow(entry, householdId) {
  return {
    id: entry.id,
    household_id: householdId,
    recipe_id: entry.recipeId,
    date: entry.date,
    meal_slot: entry.mealSlot || "dinner",
    servings: entry.servings == null || entry.servings === "" ? null : Number(entry.servings),
    notes: String(entry.notes || ""),
    created_at: entry.createdAt || new Date().toISOString(),
  };
}

export function rowToMealEntry(row) {
  if (!row) return null;
  return {
    id: row.id,
    recipeId: row.recipe_id,
    date: row.date,
    mealSlot: row.meal_slot || "dinner",
    servings: row.servings == null ? "" : Number(row.servings),
    notes: row.notes || "",
    createdAt: row.created_at || "",
  };
}

export function eatenToRow(entry, householdId) {
  return {
    id: entry.id,
    household_id: householdId,
    recipe_id: entry.recipeId,
    date: entry.date,
    meal_slot: entry.mealSlot || "dinner",
    source: entry.source || "manual",
    created_at: entry.createdAt || new Date().toISOString(),
  };
}

export function rowToEaten(row) {
  if (!row) return null;
  return {
    id: row.id,
    recipeId: row.recipe_id,
    date: row.date,
    mealSlot: row.meal_slot || "dinner",
    source: row.source || "manual",
    createdAt: row.created_at || "",
  };
}

export function shoppingToRow(shopping, householdId) {
  const s = { ...emptyShopping(), ...(shopping || {}) };
  return {
    household_id: householdId,
    checked_keys: s.checkedKeys || [],
    manual_items: s.manualItems || [],
    section_overrides: s.sectionOverrides || {},
    range_start: s.rangeStart || "",
    range_end: s.rangeEnd || "",
    saved_lists: s.savedLists || [],
    suppress_plan_items: Boolean(s.suppressPlanItems),
    updated_at: new Date().toISOString(),
  };
}

export function rowToShopping(row) {
  if (!row) return emptyShopping();
  return {
    checkedKeys: Array.isArray(row.checked_keys) ? row.checked_keys : [],
    manualItems: Array.isArray(row.manual_items) ? row.manual_items : [],
    sectionOverrides:
      row.section_overrides && typeof row.section_overrides === "object"
        ? row.section_overrides
        : {},
    rangeStart: row.range_start || "",
    rangeEnd: row.range_end || "",
    savedLists: Array.isArray(row.saved_lists) ? row.saved_lists : [],
    suppressPlanItems: Boolean(row.suppress_plan_items),
  };
}

/**
 * Build a full app root document from cloud table payloads.
 */
export function cloudRowsToAppRoot({
  recipes = [],
  mealEntries = [],
  eatenLog = [],
  shopping = null,
  meta = {},
} = {}) {
  return {
    version: DATA_VERSION,
    recipes: recipes.map(rowToRecipe).filter(Boolean),
    mealEntries: mealEntries.map(rowToMealEntry).filter(Boolean),
    eatenLog: eatenLog.map(rowToEaten).filter(Boolean),
    shopping: rowToShopping(shopping),
    meta: {
      seeded: Boolean(meta.seeded),
      createdAt: meta.createdAt || new Date().toISOString(),
      cloudSyncedAt: new Date().toISOString(),
      ...meta,
    },
  };
}

/** True when cloud household already has meaningful rows. */
export function cloudHouseholdHasData({ recipes = [], mealEntries = [], eatenLog = [] } = {}) {
  return recipes.length > 0 || mealEntries.length > 0 || eatenLog.length > 0;
}

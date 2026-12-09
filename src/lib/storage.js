/**
 * storage.js
 * Local data layer for Calorie Club. Today this talks to IndexedDB in the
 * browser (with an in-memory fallback for tests / SSR). The public API is
 * intentionally small so a cloud database can be swapped in later without
 * rewriting the screens.
 */

import { DATA_VERSION } from "@/lib/constants";
import { normalizeCategories } from "@/lib/eaten";
import { withRecipeMetaDefaults } from "@/lib/recipeMeta";
import {
  createSampleMealEntries,
  createSampleRecipes,
  isSampleRecipe,
} from "@/lib/seed";
import { clearCurrentShoppingList } from "@/lib/shopping";

const DB_NAME = "calorie-club";
const DB_VERSION = 1;
const STORE = "app";
const ROOT_KEY = "root";

const EMPTY_ROOT = () => ({
  version: DATA_VERSION,
  recipes: [],
  mealEntries: [],
  eatenLog: [],
  shopping: {
    checkedKeys: [],
    manualItems: [],
    sectionOverrides: {},
    rangeStart: "",
    rangeEnd: "",
    savedLists: [],
    // When true, plan ingredients stay hidden until "Build list from plan".
    suppressPlanItems: false,
  },
  meta: {
    seeded: false,
    createdAt: new Date().toISOString(),
  },
});

/** Ensure recipes use categories[] + tags[] + isFavorite + oven meta shape. */
function migrateRecipe(recipe) {
  if (!recipe || typeof recipe !== "object") return recipe;
  const categories = normalizeCategories(recipe);
  const tags = Array.isArray(recipe.tags)
    ? recipe.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];
  return withRecipeMetaDefaults({
    ...recipe,
    categories,
    tags,
    sourceUrl: recipe.sourceUrl || "",
    sourceName: recipe.sourceName || "",
    book: recipe.book || "",
    page: recipe.page || "",
    // Older exports / samples without the flag stay unfavorited.
    isFavorite: Boolean(recipe.isFavorite),
    // Backfill starter recipes that lost (or never had) isSample.
    isSample: isSampleRecipe(recipe),
  });
}

function migrateRoot(root) {
  const base = { ...EMPTY_ROOT(), ...root };
  return {
    ...base,
    recipes: (base.recipes || []).map(migrateRecipe),
    mealEntries: Array.isArray(base.mealEntries) ? base.mealEntries : [],
    eatenLog: Array.isArray(base.eatenLog) ? base.eatenLog : [],
    shopping: {
      ...EMPTY_ROOT().shopping,
      ...(base.shopping || {}),
      suppressPlanItems: Boolean(base.shopping?.suppressPlanItems),
    },
    meta: { ...EMPTY_ROOT().meta, ...(base.meta || {}) },
  };
}

let memoryRoot = null;
let dbPromise = null;

function canUseIndexedDb() {
  return typeof indexedDB !== "undefined";
}

function openDb() {
  if (!canUseIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
  return dbPromise;
}

async function idbGet(key) {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, value) {
  const db = await openDb();
  if (!db) {
    memoryRoot = value;
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Read the whole app document, seeding samples on first run. */
export async function loadAppData() {
  let root = null;
  if (canUseIndexedDb()) {
    try {
      root = await idbGet(ROOT_KEY);
    } catch {
      root = memoryRoot;
    }
  } else {
    root = memoryRoot;
  }

  if (!root) {
    root = EMPTY_ROOT();
    const recipes = createSampleRecipes();
    root.recipes = recipes;
    root.mealEntries = createSampleMealEntries(recipes);
    root.eatenLog = [];
    root.meta.seeded = true;
    await saveAppData(root);
    return structuredClone(migrateRoot(root));
  }

  return structuredClone(migrateRoot(root));
}

/** Persist the whole app document. */
export async function saveAppData(root) {
  const next = migrateRoot({
    ...root,
    version: DATA_VERSION,
  });
  memoryRoot = next;
  if (canUseIndexedDb()) {
    await idbSet(ROOT_KEY, next);
  }
  return structuredClone(next);
}

/** Export everything as a plain JSON-serializable object. */
export async function exportData() {
  const data = await loadAppData();
  return {
    app: "calorie-club",
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

/**
 * Import a previously exported JSON blob.
 * Replaces recipes, meal plan, and shopping state.
 */
export async function importData(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Import file is not valid JSON data.");
  }
  const recipes = Array.isArray(payload.recipes) ? payload.recipes : null;
  const mealEntries = Array.isArray(payload.mealEntries) ? payload.mealEntries : null;
  if (!recipes || !mealEntries) {
    throw new Error("Import file is missing recipes or mealEntries.");
  }
  const next = {
    version: DATA_VERSION,
    recipes,
    mealEntries,
    eatenLog: Array.isArray(payload.eatenLog) ? payload.eatenLog : [],
    shopping: {
      ...EMPTY_ROOT().shopping,
      ...(payload.shopping || {}),
    },
    meta: {
      seeded: Boolean(payload.meta?.seeded),
      createdAt: payload.meta?.createdAt || new Date().toISOString(),
      importedAt: new Date().toISOString(),
    },
  };
  return saveAppData(next);
}

/** Remove sample recipes and any meal entries that pointed at them. */
export async function removeSampleData() {
  const data = await loadAppData();
  const sampleIds = new Set(data.recipes.filter((r) => isSampleRecipe(r)).map((r) => r.id));
  data.recipes = data.recipes.filter((r) => !isSampleRecipe(r));
  data.mealEntries = data.mealEntries.filter((e) => !sampleIds.has(e.recipeId));
  data.eatenLog = (data.eatenLog || []).filter((e) => !sampleIds.has(e.recipeId));
  data.meta.seeded = false;
  return saveAppData(data);
}

/**
 * Clear the meal plan (and optionally starter/sample recipes).
 * User-created / imported recipes are never deleted.
 * Also blanks plan-derived shopping list rows so the cleared plan
 * does not keep showing up on Shopping.
 *
 * @param {{ clearSampleRecipes?: boolean }} [options]
 */
export async function resetMealPlan({ clearSampleRecipes = false } = {}) {
  const data = await loadAppData();

  data.mealEntries = [];
  data.shopping = clearCurrentShoppingList(data.shopping || {});

  if (clearSampleRecipes) {
    const sampleIds = new Set(data.recipes.filter((r) => isSampleRecipe(r)).map((r) => r.id));
    data.recipes = data.recipes.filter((r) => !isSampleRecipe(r));
    data.eatenLog = (data.eatenLog || []).filter((e) => !sampleIds.has(e.recipeId));
    data.meta = {
      ...(data.meta || {}),
      seeded: false,
      planResetAt: new Date().toISOString(),
    };
  } else {
    data.meta = {
      ...(data.meta || {}),
      planResetAt: new Date().toISOString(),
    };
  }

  return saveAppData(data);
}

/** Wipe everything and re-seed samples (handy while developing). */
export async function resetToSamples() {
  memoryRoot = null;
  if (canUseIndexedDb()) {
    const db = await openDb();
    if (db) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(ROOT_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  }
  return loadAppData();
}

/** Test helper: clear in-memory + IndexedDB without re-seeding. */
export async function __resetStorageForTests() {
  memoryRoot = null;
  // Close any open connection first — otherwise deleteDatabase can hang
  // forever (especially under fake-indexeddb in Vitest).
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db?.close?.();
    } catch {
      // ignore
    }
  }
  dbPromise = null;
  if (typeof indexedDB !== "undefined" && indexedDB.deleteDatabase) {
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      const done = () => resolve();
      req.onsuccess = done;
      req.onerror = done;
      req.onblocked = done;
      // Safety valve so a stuck driver cannot freeze the suite.
      setTimeout(done, 200);
    });
  }
}

export function createEmptyRecipe() {
  const now = new Date().toISOString();
  return {
    id: `recipe-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    title: "",
    categories: ["dinner"],
    tags: [],
    sourceUrl: "",
    sourceName: "",
    book: "",
    page: "",
    servings: 4,
    prepMinutes: 0,
    cookMinutes: 0,
    ovenTemp: "",
    ovenTempUnit: "F",
    caloriesPerServing: "",
    photoDataUrl: "",
    prepNotes: "",
    ingredients: [{ id: `ing-${Date.now()}`, quantity: "", unit: "", item: "", note: "" }],
    steps: [{ id: `step-${Date.now()}`, text: "" }],
    isFavorite: false,
    isSample: false,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * storage.test.js
 * Import / export round-trip and first-run seeding using fake IndexedDB.
 */

import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetStorageForTests,
  exportData,
  importData,
  loadAppData,
  removeSampleData,
  resetMealPlan,
  saveAppData,
} from "@/lib/storage";

beforeEach(async () => {
  await __resetStorageForTests();
});

describe("storage seed + export/import", () => {
  it("seeds sample recipes on first load", async () => {
    const data = await loadAppData();
    expect(data.meta.seeded).toBe(true);
    expect(data.recipes.length).toBeGreaterThanOrEqual(3);
    expect(data.recipes.every((r) => r.isSample)).toBe(true);
  });

  it("round-trips export and import", async () => {
    const original = await loadAppData();
    original.recipes.push({
      id: "custom-1",
      title: "Custom Soup",
      category: "dinner",
      servings: 2,
      ingredients: [],
      steps: [],
      isSample: false,
    });
    await saveAppData(original);

    const exported = await exportData();
    expect(exported.app).toBe("calorie-club");
    expect(exported.recipes.some((r) => r.id === "custom-1")).toBe(true);

    await __resetStorageForTests();
    const blank = await loadAppData();
    expect(blank.recipes.some((r) => r.id === "custom-1")).toBe(false);

    await importData(exported);
    const restored = await loadAppData();
    expect(restored.recipes.some((r) => r.id === "custom-1")).toBe(true);
    expect(restored.mealEntries.length).toBe(exported.mealEntries.length);
  });

  it("removes sample recipes cleanly", async () => {
    await loadAppData();
    const cleaned = await removeSampleData();
    expect(cleaned.recipes.filter((r) => r.isSample)).toHaveLength(0);
    expect(cleaned.meta.seeded).toBe(false);
  });

  it("backfills isSample for known starter ids missing the flag", async () => {
    const data = await loadAppData();
    data.recipes[0] = { ...data.recipes[0], isSample: false };
    await saveAppData(data);
    const reloaded = await loadAppData();
    expect(reloaded.recipes.find((r) => r.id === data.recipes[0].id)?.isSample).toBe(true);
  });

  it("clears meal plan only and blanks plan shopping without deleting samples", async () => {
    const seeded = await loadAppData();
    expect(seeded.mealEntries.length).toBeGreaterThan(0);
    seeded.shopping = {
      ...seeded.shopping,
      checkedKeys: ["milk"],
      manualItems: [{ id: "m1", key: "manual-m1", item: "paper towels" }],
      suppressPlanItems: false,
    };
    seeded.recipes.push({
      id: "custom-keep",
      title: "My Soup",
      categories: ["dinner"],
      tags: [],
      servings: 2,
      ingredients: [],
      steps: [],
      isSample: false,
    });
    await saveAppData(seeded);

    const cleared = await resetMealPlan({ clearSampleRecipes: false });
    expect(cleared.mealEntries).toEqual([]);
    expect(cleared.shopping.checkedKeys).toEqual([]);
    expect(cleared.shopping.manualItems).toEqual([]);
    expect(cleared.shopping.suppressPlanItems).toBe(true);
    expect(cleared.recipes.some((r) => r.isSample)).toBe(true);
    expect(cleared.recipes.some((r) => r.id === "custom-keep")).toBe(true);
    expect(cleared.meta.seeded).toBe(true);

    const again = await loadAppData();
    expect(again.mealEntries).toEqual([]);
    expect(again.recipes.some((r) => r.isSample)).toBe(true);
  });

  it("clears plan and sample recipes but keeps user recipes", async () => {
    const seeded = await loadAppData();
    seeded.recipes.push({
      id: "custom-keep-2",
      title: "Imported Chili",
      categories: ["dinner"],
      tags: [],
      servings: 4,
      ingredients: [],
      steps: [],
      isSample: false,
    });
    seeded.eatenLog = [
      { id: "e1", recipeId: "sample-taco-salad", date: "2026-12-01", mealSlot: "dinner" },
      { id: "e2", recipeId: "custom-keep-2", date: "2026-12-02", mealSlot: "dinner" },
    ];
    await saveAppData(seeded);

    const cleared = await resetMealPlan({ clearSampleRecipes: true });
    expect(cleared.mealEntries).toEqual([]);
    expect(cleared.recipes.filter((r) => r.isSample)).toHaveLength(0);
    expect(cleared.recipes.map((r) => r.id)).toEqual(["custom-keep-2"]);
    expect(cleared.eatenLog.map((e) => e.id)).toEqual(["e2"]);
    expect(cleared.meta.seeded).toBe(false);
    expect(cleared.shopping.suppressPlanItems).toBe(true);

    const again = await loadAppData();
    expect(again.recipes.every((r) => !r.isSample)).toBe(true);
    expect(again.mealEntries).toEqual([]);
  });

  it("rejects bad import payloads", async () => {
    await expect(importData({})).rejects.toThrow(/missing/i);
  });

  it("persists isFavorite and defaults missing flags on import", async () => {
    const data = await loadAppData();
    data.recipes[0] = { ...data.recipes[0], isFavorite: true };
    await saveAppData(data);

    const exported = await exportData();
    expect(exported.recipes[0].isFavorite).toBe(true);

    // Older export shape without isFavorite still imports cleanly.
    const legacy = {
      ...exported,
      recipes: exported.recipes.map(({ isFavorite: _drop, ...rest }, index) =>
        index === 0 ? rest : { ...rest, isFavorite: true },
      ),
    };
    await __resetStorageForTests();
    await importData(legacy);
    const restored = await loadAppData();
    expect(restored.recipes[0].isFavorite).toBe(false);
    expect(restored.recipes[1].isFavorite).toBe(true);
  });

  it("persists sourceName on export/import and defaults when missing", async () => {
    const data = await loadAppData();
    data.recipes[0] = {
      ...data.recipes[0],
      sourceUrl: "https://www.allrecipes.com/recipe/1/",
      sourceName: "Allrecipes",
    };
    await saveAppData(data);
    const exported = await exportData();
    expect(exported.recipes[0].sourceName).toBe("Allrecipes");

    const legacy = {
      ...exported,
      recipes: exported.recipes.map(({ sourceName: _s, ...rest }) => rest),
    };
    await __resetStorageForTests();
    await importData(legacy);
    const restored = await loadAppData();
    expect(restored.recipes[0].sourceUrl).toContain("allrecipes.com");
    expect(restored.recipes[0].sourceName).toBe("");
  });

  it("persists book and page and defaults when missing", async () => {
    const data = await loadAppData();
    data.recipes[0] = {
      ...data.recipes[0],
      book: "Dessert Person",
      page: "112",
    };
    await saveAppData(data);
    const exported = await exportData();
    expect(exported.recipes[0].book).toBe("Dessert Person");
    expect(exported.recipes[0].page).toBe("112");

    const legacy = {
      ...exported,
      recipes: exported.recipes.map(({ book: _b, page: _p, ...rest }) => rest),
    };
    await __resetStorageForTests();
    await importData(legacy);
    const restored = await loadAppData();
    expect(restored.recipes[0].book).toBe("");
    expect(restored.recipes[0].page).toBe("");
  });

  it("persists cook time + oven temp and defaults missing meta on import", async () => {
    const data = await loadAppData();
    data.recipes[0] = {
      ...data.recipes[0],
      cookMinutes: 75,
      ovenTemp: 350,
      ovenTempUnit: "F",
    };
    await saveAppData(data);
    const exported = await exportData();
    expect(exported.recipes[0].cookMinutes).toBe(75);
    expect(exported.recipes[0].ovenTemp).toBe(350);
    expect(exported.recipes[0].ovenTempUnit).toBe("F");

    const legacy = {
      ...exported,
      recipes: exported.recipes.map(({ ovenTemp: _t, ovenTempUnit: _u, ...rest }) => rest),
    };
    await __resetStorageForTests();
    await importData(legacy);
    const restored = await loadAppData();
    expect(restored.recipes[0].ovenTemp).toBe("");
    expect(restored.recipes[0].ovenTempUnit).toBe("F");
    expect(restored.recipes[0].cookMinutes).toBe(75);
  });
});

describe("dates helpers used by plan math", () => {
  it("export includes shopping bag shape", async () => {
    const exported = await exportData();
    expect(exported.shopping).toHaveProperty("checkedKeys");
    expect(exported.shopping).toHaveProperty("manualItems");
  });
});

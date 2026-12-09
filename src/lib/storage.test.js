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

/**
 * seed.test.js
 * Starter recipe markers used by Reset / Settings.
 */

import { describe, expect, it } from "vitest";
import { SAMPLE_RECIPE_IDS, createSampleRecipes, isSampleRecipe } from "@/lib/seed";

describe("isSampleRecipe", () => {
  it("marks createSampleRecipes output as samples", () => {
    const recipes = createSampleRecipes();
    expect(recipes.length).toBe(SAMPLE_RECIPE_IDS.length);
    expect(recipes.every((r) => isSampleRecipe(r))).toBe(true);
    expect(recipes.map((r) => r.id).sort()).toEqual([...SAMPLE_RECIPE_IDS].sort());
  });

  it("detects known seed ids even without isSample", () => {
    expect(
      isSampleRecipe({ id: "sample-sheet-pan-chicken", isSample: false, title: "Chicken" }),
    ).toBe(true);
  });

  it("never treats user or imported recipes as samples", () => {
    expect(isSampleRecipe({ id: "recipe-abc", isSample: false, title: "Soup" })).toBe(false);
    expect(isSampleRecipe({ id: "imported-1", title: "Pasta" })).toBe(false);
    expect(isSampleRecipe(null)).toBe(false);
  });
});

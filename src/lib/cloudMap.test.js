/**
 * cloudMap.test.js
 * Round-trip mapping between IndexedDB app shapes and Supabase rows.
 */

import { describe, expect, it } from "vitest";
import {
  cloudHouseholdHasData,
  cloudRowsToAppRoot,
  recipeToRow,
  rowToRecipe,
  shoppingToRow,
  rowToShopping,
  mealEntryToRow,
  rowToMealEntry,
  eatenToRow,
  rowToEaten,
} from "@/lib/cloudMap";

describe("recipe mapping", () => {
  it("marks known starter recipe ids as samples even when the row flag is false", () => {
    const row = {
      id: "sample-overnight-oats",
      title: "Berry Overnight Oats",
      categories: ["breakfast"],
      tags: [],
      source_url: "",
      source_name: "",
      servings: 2,
      prep_minutes: 10,
      cook_minutes: 0,
      oven_temp: "",
      oven_temp_unit: "F",
      calories_per_serving: "",
      photo_data_url: "",
      prep_notes: "",
      ingredients: [],
      steps: [],
      is_favorite: false,
      is_sample: false,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    };
    const recipe = rowToRecipe(row);
    expect(recipe.isSample).toBe(true);
    expect(recipeToRow(recipe, "hh-1").is_sample).toBe(true);
  });

  it("round-trips favorites and samples", () => {
    const recipe = {
      id: "r1",
      title: "Tacos",
      categories: ["dinner", "quick"],
      tags: ["weeknight"],
      sourceUrl: "https://example.com",
      sourceName: "Example Kitchen",
      book: "Dessert Person",
      page: "112",
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 75,
      ovenTemp: 350,
      ovenTempUnit: "F",
      caloriesPerServing: 500,
      photoDataUrl: "",
      prepNotes: "Chop ahead",
      ingredients: [{ id: "i1", item: "tortillas", quantity: 8, unit: "", note: "" }],
      steps: [{ id: "s1", text: "Warm tortillas" }],
      isFavorite: true,
      isSample: false,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    };
    const row = recipeToRow(recipe, "hh-1");
    expect(row.household_id).toBe("hh-1");
    expect(row.is_favorite).toBe(true);
    expect(row.is_sample).toBe(false);
    expect(row.source_url).toBe("https://example.com");
    expect(row.source_name).toBe("Example Kitchen");
    expect(row.book).toBe("Dessert Person");
    expect(row.page).toBe("112");
    expect(row.cook_minutes).toBe(75);
    expect(row.oven_temp).toBe("350");
    expect(row.oven_temp_unit).toBe("F");

    const back = rowToRecipe(row);
    expect(back.title).toBe("Tacos");
    expect(back.isFavorite).toBe(true);
    expect(back.categories).toEqual(["dinner", "quick"]);
    expect(back.sourceUrl).toBe("https://example.com");
    expect(back.sourceName).toBe("Example Kitchen");
    expect(back.book).toBe("Dessert Person");
    expect(back.page).toBe("112");
    expect(back.cookMinutes).toBe(75);
    expect(back.ovenTemp).toBe(350);
    expect(back.ovenTempUnit).toBe("F");
  });

  it("defaults missing oven temp and source name from older rows", () => {
    const back = rowToRecipe({
      id: "legacy",
      title: "Soup",
      categories: ["dinner"],
      tags: [],
      prep_minutes: 5,
      cook_minutes: 20,
    });
    expect(back.ovenTemp).toBe("");
    expect(back.ovenTempUnit).toBe("F");
    expect(back.sourceName).toBe("");
    expect(back.book).toBe("");
    expect(back.page).toBe("");
  });
});

describe("plan / eaten / shopping mapping", () => {
  it("round-trips meal entries and eaten log", () => {
    const meal = {
      id: "m1",
      recipeId: "r1",
      date: "2026-12-09",
      mealSlot: "dinner",
      servings: 4,
      notes: "",
    };
    expect(rowToMealEntry(mealEntryToRow(meal, "hh"))).toMatchObject(meal);

    const eaten = {
      id: "e1",
      recipeId: "r1",
      date: "2026-12-08",
      mealSlot: "dinner",
      source: "manual",
    };
    expect(rowToEaten(eatenToRow(eaten, "hh"))).toMatchObject(eaten);
  });

  it("round-trips shopping state including suppressPlanItems", () => {
    const shopping = {
      checkedKeys: ["a"],
      manualItems: [{ id: "m", item: "milk" }],
      sectionOverrides: { milk: "dairy" },
      rangeStart: "2026-12-08",
      rangeEnd: "2026-12-14",
      savedLists: [],
      suppressPlanItems: true,
    };
    const back = rowToShopping(shoppingToRow(shopping, "hh"));
    expect(back).toEqual(shopping);
  });
});

describe("cloud document assembly", () => {
  it("builds an empty app root and detects data", () => {
    const empty = cloudRowsToAppRoot();
    expect(empty.recipes).toEqual([]);
    expect(empty.shopping.suppressPlanItems).toBe(false);
    expect(cloudHouseholdHasData(empty)).toBe(false);
    expect(cloudHouseholdHasData({ recipes: [{ id: "r" }] })).toBe(true);
  });
});

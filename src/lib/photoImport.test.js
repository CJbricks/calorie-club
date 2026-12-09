/**
 * photoImport.test.js
 * Schema defaults + mapping from vision output → recipe draft.
 */

import { describe, expect, it } from "vitest";
import {
  blankOptionalText,
  DEFAULT_PHOTO_IMPORT_MODEL,
  mapPhotoRecipeToApp,
  photoRecipeSchema,
  resolvePhotoImportModel,
} from "@/lib/photoImport";

describe("blankOptionalText", () => {
  it("blanks null, undefined, empty, and placeholder strings", () => {
    expect(blankOptionalText(null)).toBe("");
    expect(blankOptionalText(undefined)).toBe("");
    expect(blankOptionalText("")).toBe("");
    expect(blankOptionalText("   ")).toBe("");
    expect(blankOptionalText("null")).toBe("");
    expect(blankOptionalText("NULL")).toBe("");
    expect(blankOptionalText(" None ")).toBe("");
    expect(blankOptionalText("n/a")).toBe("");
    expect(blankOptionalText("N/A")).toBe("");
    expect(blankOptionalText("unknown")).toBe("");
  });

  it("keeps real text trimmed", () => {
    expect(blankOptionalText(" Dessert Person ")).toBe("Dessert Person");
    expect(blankOptionalText("p. 112")).toBe("p. 112");
  });
});

describe("photoRecipeSchema", () => {
  it("fills defaults for sparse model output", () => {
    const parsed = photoRecipeSchema.parse({
      foundRecipe: true,
      title: "Lemon Cake",
    });
    expect(parsed.ingredients).toEqual([]);
    expect(parsed.steps).toEqual([]);
    expect(parsed.notes).toBe("");
    expect(parsed.book).toBe("");
    expect(parsed.page).toBe("");
  });
});

describe("mapPhotoRecipeToApp", () => {
  it("maps ingredients through parseIngredientLine and keeps book/page", () => {
    const recipe = mapPhotoRecipeToApp({
      foundRecipe: true,
      title: "Lemon Olive Oil Cake",
      servings: 8,
      prepMinutes: 15,
      cookMinutes: 45,
      ovenTemp: 350,
      ovenTempUnit: "F",
      ingredients: [
        "2 cups all-purpose flour",
        "1 cup sugar",
        "3 large eggs",
        "salt to taste",
      ],
      steps: [
        "Heat oven to 350°F. Grease a 9-inch pan.",
        "Whisk flour, baking powder, and salt.",
        "Bake 45 minutes until golden.",
      ],
      notes: "Dust with powdered sugar.",
      book: "Dessert Person",
      page: "p. 112",
    });

    expect(recipe.title).toBe("Lemon Olive Oil Cake");
    expect(recipe.servings).toBe(8);
    expect(recipe.prepMinutes).toBe(15);
    expect(recipe.cookMinutes).toBe(45);
    expect(recipe.ovenTemp).toBe(350);
    expect(recipe.ovenTempUnit).toBe("F");
    expect(recipe.book).toBe("Dessert Person");
    expect(recipe.page).toBe("112");
    expect(recipe.prepNotes).toBe("Dust with powdered sugar.");
    expect(recipe.categories).toContain("desserts");
    expect(recipe.ingredients[0]).toMatchObject({
      quantity: 2,
      unit: "cup",
      item: "all-purpose flour",
    });
    expect(recipe.ingredients[3]).toMatchObject({
      item: "salt to taste",
    });
    expect(recipe.steps).toHaveLength(3);
    expect(recipe.steps[0].text).toMatch(/350/);
    expect(recipe.sourceUrl).toBe("");
    expect(recipe.photoDataUrl).toBe("");
  });

  it("blanks placeholder strings on optional draft fields", () => {
    const recipe = mapPhotoRecipeToApp({
      foundRecipe: true,
      title: "Soup",
      notes: "null",
      book: "None",
      page: "n/a",
      ingredients: ["2 cups broth, unknown"],
      steps: ["Simmer."],
    });

    expect(recipe.book).toBe("");
    expect(recipe.page).toBe("");
    expect(recipe.prepNotes).toBe("");
    expect(recipe.ingredients[0].note).toBe("");
  });

  it("throws a friendly error when foundRecipe is false", () => {
    expect(() =>
      mapPhotoRecipeToApp({
        foundRecipe: false,
        title: "",
        ingredients: [],
        steps: [],
      }),
    ).toThrow(/Paste text/i);
  });

  it("defaults servings and blank oven temp", () => {
    const recipe = mapPhotoRecipeToApp({
      foundRecipe: true,
      title: "Weeknight Soup",
      ingredients: ["2 cups broth"],
      steps: ["Simmer 10 minutes."],
    });
    expect(recipe.servings).toBe(4);
    expect(recipe.ovenTemp).toBe("");
    expect(recipe.book).toBe("");
    expect(recipe.page).toBe("");
  });
});

describe("resolvePhotoImportModel", () => {
  it("uses PHOTO_IMPORT_MODEL when set", () => {
    expect(resolvePhotoImportModel({ PHOTO_IMPORT_MODEL: "google/gemini-2.5-flash-lite" })).toBe(
      "google/gemini-2.5-flash-lite",
    );
  });

  it("defaults to gemini 2.5 flash", () => {
    expect(resolvePhotoImportModel({})).toBe(DEFAULT_PHOTO_IMPORT_MODEL);
  });
});

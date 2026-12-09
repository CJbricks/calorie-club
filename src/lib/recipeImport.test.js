/**
 * recipeImport.test.js
 * JSON-LD / microdata fixtures → Calorie Club recipe drafts.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { durationToMinutes } from "@/lib/iso8601";
import { parseIngredientLine } from "@/lib/parseIngredientLine";
import { importRecipeFromHtml } from "@/lib/recipeImport";

const fixturesDir = path.join(import.meta.dirname, "fixtures");

function loadFixture(name) {
  return fs.readFileSync(path.join(fixturesDir, name), "utf8");
}

describe("durationToMinutes", () => {
  it("parses ISO durations", () => {
    expect(durationToMinutes("PT15M")).toBe(15);
    expect(durationToMinutes("PT1H15M")).toBe(75);
    expect(durationToMinutes("PT12M")).toBe(12);
  });
});

describe("parseIngredientLine", () => {
  it("splits quantity, unit, item, and note", () => {
    expect(parseIngredientLine("2 1/4 cups all-purpose flour")).toMatchObject({
      quantity: 2.25,
      unit: "cup",
      item: "all-purpose flour",
    });
    expect(parseIngredientLine("1 cup butter, softened")).toMatchObject({
      quantity: 1,
      unit: "cup",
      item: "butter",
      note: "softened",
    });
    expect(parseIngredientLine("salt to taste")).toMatchObject({
      quantity: "",
      item: "salt to taste",
    });
  });
});

describe("importRecipeFromHtml", () => {
  it("imports an Allrecipes-style JSON-LD recipe", () => {
    const html = loadFixture("recipe-allrecipes-style.html");
    const recipe = importRecipeFromHtml(html, "https://www.allrecipes.com/recipe/10813/cookies/");
    expect(recipe.title).toBe("Classic Chocolate Chip Cookies");
    expect(recipe.cookMinutes).toBe(12);
    expect(recipe.prepMinutes).toBe(15);
    expect(recipe.ovenTemp).toBe(375);
    expect(recipe.ovenTempUnit).toBe("F");
    expect(recipe.caloriesPerServing).toBe(180);
    expect(recipe.categories).toContain("desserts");
    expect(recipe.ingredients.length).toBeGreaterThanOrEqual(4);
    expect(recipe.ingredients[0].unit).toBe("cup");
    expect(recipe.steps.length).toBe(3);
    expect(recipe.sourceName).toBe("Allrecipes");
    expect(recipe.sourceUrl).toContain("allrecipes.com");
  });

  it("imports a @graph HowToSection recipe", () => {
    const html = loadFixture("recipe-graph-style.html");
    const recipe = importRecipeFromHtml(html, "https://www.seriouseats.com/garlic-butter-pasta");
    expect(recipe.title).toBe("Garlic Butter Pasta");
    expect(recipe.servings).toBe(4);
    expect(recipe.cookMinutes).toBe(15);
    expect(recipe.categories).toEqual(expect.arrayContaining(["dinner", "quick"]));
    expect(recipe.steps.map((s) => s.text).join(" ")).toMatch(/garlic butter/i);
    expect(recipe.sourceName).toBe("Serious Eats");
  });

  it("throws a friendly error when no recipe is present", () => {
    expect(() => importRecipeFromHtml("<html><body>Hello</body></html>", "https://example.com")).toThrow(
      /No recipe found/i,
    );
  });
});

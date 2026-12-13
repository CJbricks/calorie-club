/**
 * recipeImport.test.js
 * JSON-LD / microdata fixtures → Calorie Club recipe drafts.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { durationToMinutes } from "@/lib/iso8601";
import { parseIngredientLine } from "@/lib/parseIngredientLine";
import {
  cleanPastedIngredientLine,
  importRecipeFromHtml,
  importRecipeFromPage,
  importRecipeFromText,
} from "@/lib/recipeImport";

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

  it("normalizes package unit aliases", () => {
    expect(parseIngredientLine("1 package egg noodles")).toMatchObject({
      quantity: 1,
      unit: "package",
      item: "egg noodles",
    });
    expect(parseIngredientLine("2 packages cream cheese")).toMatchObject({
      quantity: 2,
      unit: "package",
      item: "cream cheese",
    });
    expect(parseIngredientLine("1 pkg yeast")).toMatchObject({
      quantity: 1,
      unit: "package",
      item: "yeast",
    });
    expect(parseIngredientLine("3 pkgs ramen")).toMatchObject({
      quantity: 3,
      unit: "package",
      item: "ramen",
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

  it("imports Allrecipes JSON-LD when @type is a Recipe+NewsArticle array", () => {
    const html = loadFixture("recipe-allrecipes-kugel-ld.html");
    const recipe = importRecipeFromHtml(html, "https://www.allrecipes.com/recipe/25228/kugel/");
    expect(recipe.title).toMatch(/kugel/i);
    expect(recipe.ingredients.length).toBeGreaterThanOrEqual(8);
    expect(recipe.ingredients.some((i) => /noodle/i.test(i.item))).toBe(true);
    expect(recipe.steps.length).toBeGreaterThanOrEqual(1);
    expect(recipe.sourceName).toBe("Allrecipes");
  });
});

describe("importRecipeFromText", () => {
  it("parses a pasted ingredients + instructions block", () => {
    const text = loadFixture("recipe-pasted-text.txt");
    const recipe = importRecipeFromText(text);
    expect(recipe.title).toBe("Kugel");
    expect(recipe.ingredients.length).toBeGreaterThanOrEqual(4);
    expect(recipe.ingredients[0].item).toMatch(/noodle/i);
    expect(recipe.steps.length).toBeGreaterThanOrEqual(2);
    expect(recipe.ovenTemp).toBe(350);
  });

  it("parses Jina-style markdown with checkbox ingredients", () => {
    const text = loadFixture("recipe-jina-markdown.txt");
    const recipe = importRecipeFromText(text, "https://www.budgetbytes.com/homemade-pasta/");
    expect(recipe.title).toMatch(/homemade pasta/i);
    expect(recipe.ingredients.length).toBe(4);
    expect(recipe.ingredients[0].unit).toMatch(/cup/i);
    expect(recipe.ingredients.some((i) => /egg/i.test(i.item))).toBe(true);
    expect(recipe.steps.length).toBeGreaterThanOrEqual(3);
    expect(recipe.sourceName).toBe("Budgetbytes");
  });

  it("cleans reader checkbox / price noise from ingredient lines", () => {
    expect(cleanPastedIngredientLine("*   ▢  1¼ cup(200 g)all purpose flour($0.29*)")).toMatch(
      /flour/i,
    );
    expect(cleanPastedIngredientLine("*   ▢  1¼ cup(200 g)all purpose flour($0.29*)")).not.toMatch(
      /\$/,
    );
  });
});

describe("importRecipeFromPage", () => {
  it("uses HTML JSON-LD when content-type is html", () => {
    const html = loadFixture("recipe-allrecipes-style.html");
    const recipe = importRecipeFromPage({
      text: html,
      url: "https://www.allrecipes.com/recipe/10813/cookies/",
      contentType: "text/html",
    });
    expect(recipe.title).toBe("Classic Chocolate Chip Cookies");
  });

  it("falls back to text parsing for plain reader output", () => {
    const text = loadFixture("recipe-jina-markdown.txt");
    const recipe = importRecipeFromPage({
      text,
      url: "https://www.budgetbytes.com/homemade-pasta/",
      contentType: "text/plain",
    });
    expect(recipe.title).toMatch(/pasta/i);
    expect(recipe.ingredients.length).toBe(4);
  });
});

/**
 * Live smoke checks against popular recipe hosts.
 * Skipped unless RUN_LIVE_RECIPE_FETCH=1 (flaky third parties; not for CI).
 */

import { describe, expect, it } from "vitest";
import { fetchRecipePage } from "@/lib/recipeFetch";
import { importRecipeFromPage } from "@/lib/recipeImport";

const enabled = process.env.RUN_LIVE_RECIPE_FETCH === "1";

async function importUrl(url) {
  return fetchRecipePage(url, (page) => importRecipeFromPage(page), {
    timeoutMs: 25000,
    maxBytes: 2_500_000,
  });
}

describe.skipIf(!enabled)("live recipe fetch", () => {
  it(
    "imports Allrecipes via archive fallback when People Inc blocks direct fetch",
    async () => {
      const { recipe, via } = await importUrl("https://www.allrecipes.com/recipe/25228/kugel/");
      expect(recipe.title).toMatch(/kugel/i);
      expect(recipe.ingredients.length).toBeGreaterThan(5);
      expect(["wayback", "jina", "direct"]).toContain(via);
    },
    90000,
  );

  it(
    "imports Food Network directly",
    async () => {
      const { recipe, via } = await importUrl(
        "https://www.foodnetwork.com/recipes/alton-brown/baked-macaroni-and-cheese-recipe-1939524",
      );
      expect(recipe.title).toMatch(/macaroni|cheese/i);
      expect(recipe.ingredients.length).toBeGreaterThan(5);
      expect(via).toBeTruthy();
    },
    90000,
  );

  it(
    "imports Serious Eats when a Wayback snapshot exists",
    async () => {
      const { recipe, via } = await importUrl(
        "https://www.seriouseats.com/recipes/2013/12/the-food-lab-best-chocolate-chip-cookie-recipe.html",
      );
      expect(recipe.title).toMatch(/chocolate chip/i);
      expect(recipe.ingredients.length).toBeGreaterThan(5);
      expect(via).toBeTruthy();
    },
    90000,
  );

  it(
    "imports NYT Cooking public pages",
    async () => {
      const { recipe, via } = await importUrl(
        "https://cooking.nytimes.com/recipes/1026512-sheet-pan-malai-chicken-and-potatoes",
      );
      expect(recipe.title).toMatch(/chicken|potato/i);
      expect(recipe.ingredients.length).toBeGreaterThan(5);
      expect(via).toBeTruthy();
    },
    90000,
  );

  it(
    "imports Budget Bytes via reader fallback when Cloudflare challenges direct fetch",
    async () => {
      const { recipe, via } = await importUrl("https://www.budgetbytes.com/homemade-pasta/");
      expect(recipe.title).toMatch(/pasta/i);
      expect(recipe.ingredients.length).toBeGreaterThan(2);
      expect(["jina", "direct", "wayback"]).toContain(via);
    },
    90000,
  );

  it(
    "imports Delish directly",
    async () => {
      const { recipe, via } = await importUrl(
        "https://www.delish.com/cooking/recipe-ideas/a26870062/easy-chicken-parmesan-recipe/",
      );
      expect(recipe.title).toMatch(/chicken|parmesan/i);
      expect(recipe.ingredients.length).toBeGreaterThan(5);
      expect(via).toBeTruthy();
    },
    90000,
  );

  it(
    "imports Tasty directly",
    async () => {
      const { recipe, via } = await importUrl(
        "https://tasty.co/recipe/the-best-chewy-chocolate-chip-cookies",
      );
      expect(recipe.title).toMatch(/chocolate chip/i);
      expect(recipe.ingredients.length).toBeGreaterThan(5);
      expect(via).toBeTruthy();
    },
    90000,
  );

  it(
    "surfaces a paste fallback when Simply Recipes blocks every automatic path",
    async () => {
      // People Inc blocks direct (402) and Jina (451); many modern Simply
      // Recipes URLs also have no Wayback captures.
      await expect(
        importUrl("https://www.simplyrecipes.com/easy-chicken-curry-recipe-5184615"),
      ).rejects.toThrow(/paste the recipe text/i);
    },
    90000,
  );
});

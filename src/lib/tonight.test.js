/**
 * tonight.test.js
 * Quiz → search query and recipe-site URL builders for
 * "Try Something New".
 */

import { describe, expect, it } from "vitest";
import {
  RECIPE_SEARCH_SITES,
  buildRecipeSearchLinks,
  buildSearchQuery,
  describeQuizAnswers,
} from "@/lib/tonight";

describe("buildSearchQuery", () => {
  it("combines category, time, protein, vibe, and use-up ingredients", () => {
    const q = buildSearchQuery({
      category: "dinner",
      time: "under20",
      protein: "chicken",
      vibe: "mexican",
      useUp: "tortillas, lime",
      avoid: "cilantro",
    });
    expect(q).toContain("dinner");
    expect(q).toContain("quick 20 minute");
    expect(q).toContain("chicken");
    expect(q).toContain("Mexican");
    expect(q).toContain("tortillas");
    expect(q).toContain("lime");
    expect(q).toContain("-cilantro");
  });

  it("falls back to a sensible default", () => {
    expect(buildSearchQuery({})).toBe("easy dinner recipe");
  });

  it("maps desserts and quick categories", () => {
    expect(buildSearchQuery({ category: "desserts" })).toContain("dessert");
    expect(buildSearchQuery({ category: "quick" })).toContain("quick");
  });
});

describe("buildRecipeSearchLinks", () => {
  it("returns six sites with encoded query URLs", () => {
    const links = buildRecipeSearchLinks("chicken tacos");
    expect(links).toHaveLength(6);
    expect(links.map((l) => l.id)).toEqual([
      "allrecipes",
      "bonappetit",
      "budgetbytes",
      "simplyrecipes",
      "seriouseats",
      "foodnetwork",
    ]);
    const byId = Object.fromEntries(links.map((l) => [l.id, l.url]));
    expect(byId.allrecipes).toBe(
      "https://www.allrecipes.com/search?q=chicken%20tacos",
    );
    expect(byId.bonappetit).toContain("bonappetit.com/search?q=");
    expect(byId.budgetbytes).toContain("budgetbytes.com/?s=");
    expect(byId.simplyrecipes).toContain("simplyrecipes.com/search?q=");
    expect(byId.seriouseats).toContain("seriouseats.com/search?q=");
    expect(byId.foodnetwork).toContain("foodnetwork.com/search?q=");
  });

  it("exposes builders on RECIPE_SEARCH_SITES", () => {
    expect(RECIPE_SEARCH_SITES.length).toBe(6);
    expect(RECIPE_SEARCH_SITES[0].buildUrl("soup")).toContain("soup");
  });
});

describe("describeQuizAnswers", () => {
  it("makes a short human blurb", () => {
    expect(
      describeQuizAnswers({
        category: "dinner",
        time: "30to45",
        protein: "salmon",
        vibe: "healthy",
      }),
    ).toBe("Dinner · 30–45 min · salmon · Healthy");
  });
});

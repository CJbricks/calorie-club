/**
 * tonight.js
 * "What do we eat tonight?" helpers: turn the Try Something New quiz
 * answers into search queries, and build real recipe-site search URLs
 * (Allrecipes, Bon Appétit, Budget Bytes, Simply Recipes, Serious Eats,
 * Food Network). Pure functions — easy to unit test, no network calls.
 */

import { CUISINE_VIBES, RECIPE_CATEGORIES, TIME_OPTIONS } from "@/lib/constants";

const CATEGORY_QUERY = {
  breakfast: "breakfast",
  dinner: "dinner",
  desserts: "dessert",
  quick: "quick easy dinner",
};

const VIBE_QUERY = {
  mexican: "Mexican",
  italian: "Italian",
  asian: "Asian",
  comfort: "comfort food",
  healthy: "healthy",
  surprise: "",
};

/**
 * Build a plain search query string from quiz answers.
 *
 * @param {object} answers
 * @param {string} [answers.category] - breakfast|dinner|desserts|quick
 * @param {string} [answers.time] - under20|30to45|hourPlus
 * @param {string} [answers.protein] - free text main protein/veggie
 * @param {string} [answers.vibe] - cuisine vibe id
 * @param {string} [answers.useUp] - ingredients to use
 * @param {string} [answers.avoid] - ingredients to avoid (appended as "-word")
 */
export function buildSearchQuery(answers = {}) {
  const parts = [];
  const cat = CATEGORY_QUERY[answers.category];
  if (cat) parts.push(cat);

  const time = TIME_OPTIONS.find((t) => t.id === answers.time);
  if (time?.query) parts.push(time.query);

  const protein = String(answers.protein || "").trim();
  if (protein) parts.push(protein);

  const vibe = VIBE_QUERY[answers.vibe];
  if (vibe) parts.push(vibe);

  const useUp = String(answers.useUp || "")
    .split(/[,/]| and /i)
    .map((s) => s.trim())
    .filter(Boolean);
  parts.push(...useUp);

  const avoid = String(answers.avoid || "")
    .split(/[,/]| and /i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((w) => `-${w.replace(/^-/, "")}`);

  const core = parts.join(" ").replace(/\s+/g, " ").trim();
  const withAvoid = [core, ...avoid].filter(Boolean).join(" ").trim();
  return withAvoid || "easy dinner recipe";
}

/** Human-readable blurb of the quiz picks. */
export function describeQuizAnswers(answers = {}) {
  const bits = [];
  const cat = RECIPE_CATEGORIES.find((c) => c.id === answers.category);
  if (cat) bits.push(cat.label);
  const time = TIME_OPTIONS.find((t) => t.id === answers.time);
  if (time) bits.push(time.label);
  if (answers.protein) bits.push(String(answers.protein).trim());
  const vibe = CUISINE_VIBES.find((v) => v.id === answers.vibe);
  if (vibe && answers.vibe !== "surprise") bits.push(vibe.label);
  return bits.filter(Boolean).join(" · ") || "Something new";
}

/**
 * Recipe-site search URL builders.
 * Query param formats match each site's public search pages.
 */
export const RECIPE_SEARCH_SITES = [
  {
    id: "allrecipes",
    label: "Allrecipes",
    buildUrl: (q) => `https://www.allrecipes.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "bonappetit",
    label: "Bon Appétit",
    buildUrl: (q) => `https://www.bonappetit.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "budgetbytes",
    label: "Budget Bytes",
    buildUrl: (q) => `https://www.budgetbytes.com/?s=${encodeURIComponent(q)}`,
  },
  {
    id: "simplyrecipes",
    label: "Simply Recipes",
    buildUrl: (q) => `https://www.simplyrecipes.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "seriouseats",
    label: "Serious Eats",
    buildUrl: (q) => `https://www.seriouseats.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "foodnetwork",
    label: "Food Network",
    // Food Network accepts ?q= on /search; also supports slug paths.
    buildUrl: (q) => `https://www.foodnetwork.com/search?q=${encodeURIComponent(q)}`,
  },
];

/**
 * Build the list of { id, label, url } buttons for the quiz results screen.
 */
export function buildRecipeSearchLinks(query) {
  const q = String(query || "").trim() || "easy dinner recipe";
  return RECIPE_SEARCH_SITES.map((site) => ({
    id: site.id,
    label: site.label,
    url: site.buildUrl(q),
    query: q,
  }));
}

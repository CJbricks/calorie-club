/**
 * eaten.test.js
 * Usage-log math: counts, summaries, favorites ranking, auto-log of past
 * meal-plan days, and category normalization.
 */

import { describe, expect, it } from "vitest";
import {
  lastEatenDate,
  madeSummary,
  normalizeCategories,
  pendingAutoLogs,
  sortByFamilyFavorites,
  suggestFamilyFavorites,
  timesEaten,
  withoutEatenLog,
} from "@/lib/eaten";

const log = [
  { recipeId: "a", date: "2026-12-02", mealSlot: "dinner" }, // Wed
  { recipeId: "a", date: "2026-11-25", mealSlot: "dinner" }, // Wed
  { recipeId: "a", date: "2026-11-18", mealSlot: "dinner" }, // Wed
  { recipeId: "b", date: "2026-12-08", mealSlot: "dinner" }, // recent
  { recipeId: "c", date: "2026-10-01", mealSlot: "dinner" },
];

describe("normalizeCategories", () => {
  it("keeps the four main categories and migrates legacy values", () => {
    expect(normalizeCategories({ categories: ["breakfast", "quick"] })).toEqual([
      "breakfast",
      "quick",
    ]);
    expect(normalizeCategories({ category: "dessert" })).toEqual(["desserts"]);
    expect(normalizeCategories({ category: "side" })).toEqual(["dinner"]);
  });
});

describe("counts and summary", () => {
  it("counts and finds last eaten", () => {
    expect(timesEaten(log, "a")).toBe(3);
    expect(lastEatenDate(log, "a")).toBe("2026-12-02");
    expect(madeSummary(log, "a", new Date(2026, 11, 9))).toMatch(/Made 3 times, last on/);
    expect(madeSummary(log, "missing")).toBe("");
  });
});

describe("favorites", () => {
  const recipes = [
    { id: "a", title: "Tacos" },
    { id: "b", title: "Soup" },
    { id: "c", title: "Pasta" },
    { id: "d", title: "Never" },
  ];

  it("sorts by frequency then title", () => {
    const sorted = sortByFamilyFavorites(recipes, log);
    // a=3, then b and c tied at 1 → title order Pasta (c) before Soup (b)
    expect(sorted.map((r) => r.id)).toEqual(["a", "c", "b", "d"]);
  });

  it("suggests weekday favorites and skips recent meals", () => {
    // 2026-12-09 is Wednesday (3). Recipe a has many Wednesday hits.
    const picks = suggestFamilyFavorites(recipes, log, {
      weekday: 3,
      today: "2026-12-09",
      cooldownDays: 3,
      limit: 3,
    });
    expect(picks[0].id).toBe("a");
    expect(picks.map((p) => p.id)).not.toContain("b"); // eaten Dec 8, within cooldown
  });
});

describe("auto-log past plan entries", () => {
  it("creates logs for past days not already recorded", () => {
    const entries = [
      { id: "m1", recipeId: "a", date: "2026-12-08", mealSlot: "dinner" },
      { id: "m2", recipeId: "a", date: "2026-12-09", mealSlot: "dinner" }, // today — skip
      { id: "m3", recipeId: "x", date: "2026-12-07", mealSlot: "dinner" },
    ];
    const existing = [{ recipeId: "a", date: "2026-12-08", mealSlot: "dinner" }];
    const pending = pendingAutoLogs(entries, existing, "2026-12-09");
    expect(pending).toHaveLength(1);
    expect(pending[0].recipeId).toBe("x");
    expect(pending[0].source).toBe("plan-auto");
  });

  it("can undo a log row", () => {
    const next = withoutEatenLog(log, { recipeId: "b", date: "2026-12-08", mealSlot: "dinner" });
    expect(timesEaten(next, "b")).toBe(0);
  });
});

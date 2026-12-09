/**
 * plan.test.js
 * Date-range meal-plan filtering and dinner/prep helpers.
 */

import { describe, expect, it } from "vitest";
import { dateRangeKeys, weekKeys } from "@/lib/dates";
import {
  dayMealCounts,
  dinnersForWeek,
  entriesInRange,
  prepNotesForWeek,
} from "@/lib/plan";

const entries = [
  { id: "1", date: "2026-12-07", mealSlot: "dinner", recipeId: "a" }, // Mon
  { id: "2", date: "2026-12-08", mealSlot: "lunch", recipeId: "b" },
  { id: "3", date: "2026-12-10", mealSlot: "dinner", recipeId: "c" },
  { id: "4", date: "2026-12-14", mealSlot: "dinner", recipeId: "d" }, // next Mon
];

const recipes = [
  { id: "a", title: "Soup", prepNotes: "Chop onions Sunday." },
  { id: "b", title: "Salad", prepNotes: "" },
  { id: "c", title: "Tacos", prepNotes: "Season meat ahead." },
  { id: "d", title: "Later", prepNotes: "Ignore me." },
];

describe("date range plan math", () => {
  it("lists inclusive date keys", () => {
    expect(dateRangeKeys("2026-12-07", "2026-12-09")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
    ]);
  });

  it("filters entries inside a range", () => {
    const inRange = entriesInRange(entries, "2026-12-07", "2026-12-10");
    expect(inRange.map((e) => e.id)).toEqual(["1", "2", "3"]);
  });

  it("builds a Monday-start week", () => {
    const week = weekKeys("2026-12-09"); // Wednesday
    expect(week[0]).toBe("2026-12-07");
    expect(week[6]).toBe("2026-12-13");
  });

  it("counts meals per day", () => {
    const counts = dayMealCounts(entries, "2026-12-07", "2026-12-08");
    expect(counts["2026-12-07"]).toBe(1);
    expect(counts["2026-12-08"]).toBe(1);
  });
});

describe("dinners and prep", () => {
  it("returns dinners for the week only", () => {
    const dinners = dinnersForWeek(entries, recipes, "2026-12-09");
    expect(dinners.map((d) => d.recipe.title)).toEqual(["Soup", "Tacos"]);
  });

  it("collects unique prep notes", () => {
    const notes = prepNotesForWeek(entries, recipes, "2026-12-09");
    expect(notes).toHaveLength(2);
    expect(notes[0].prepNotes).toContain("onions");
  });
});

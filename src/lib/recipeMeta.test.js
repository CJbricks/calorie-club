/**
 * recipeMeta.test.js
 * Cook-time and oven-temp formatting / defaults.
 */

import { describe, expect, it } from "vitest";
import {
  formatCookTime,
  formatOvenTemp,
  normalizeOvenTempUnit,
  withRecipeMetaDefaults,
} from "@/lib/recipeMeta";

describe("formatCookTime", () => {
  it("formats minutes and hours", () => {
    expect(formatCookTime("")).toBe("");
    expect(formatCookTime(0)).toBe("");
    expect(formatCookTime(45)).toBe("45 min");
    expect(formatCookTime(60)).toBe("1 hr");
    expect(formatCookTime(75)).toBe("1 hr 15 min");
    expect(formatCookTime(120)).toBe("2 hr");
  });
});

describe("oven temp", () => {
  it("defaults unit to F and formats degrees", () => {
    expect(normalizeOvenTempUnit("c")).toBe("C");
    expect(normalizeOvenTempUnit("")).toBe("F");
    expect(formatOvenTemp(350, "F")).toBe("350°F");
    expect(formatOvenTemp(180, "C")).toBe("180°C");
    expect(formatOvenTemp("", "F")).toBe("");
  });

  it("fills defaults for older recipes", () => {
    const next = withRecipeMetaDefaults({ id: "r1", title: "Soup" });
    expect(next.ovenTemp).toBe("");
    expect(next.ovenTempUnit).toBe("F");
  });
});

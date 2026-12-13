/**
 * units.test.js
 * Checks unit normalization, compatibility, and scaling helpers.
 */

import { describe, expect, it } from "vitest";
import {
  formatQuantity,
  normalizeUnit,
  scaleQuantity,
  unitsCompatible,
} from "@/lib/units";

describe("normalizeUnit", () => {
  it("maps common aliases", () => {
    expect(normalizeUnit("Cups")).toBe("cup");
    expect(normalizeUnit("tablespoons")).toBe("tbsp");
    expect(normalizeUnit("lbs")).toBe("lb");
  });

  it("maps package aliases to package", () => {
    expect(normalizeUnit("package")).toBe("package");
    expect(normalizeUnit("Packages")).toBe("package");
    expect(normalizeUnit("pkg")).toBe("package");
    expect(normalizeUnit("pkgs")).toBe("package");
  });
});

describe("unitsCompatible", () => {
  it("allows same family volume units", () => {
    expect(unitsCompatible("cup", "tbsp")).toBe(true);
    expect(unitsCompatible("tsp", "cup")).toBe(true);
  });

  it("rejects mismatched families", () => {
    expect(unitsCompatible("cup", "lb")).toBe(false);
    expect(unitsCompatible("g", "ml")).toBe(false);
  });
});

describe("scaleQuantity", () => {
  it("scales servings up and down", () => {
    expect(scaleQuantity(2, 4, 8)).toBe(4);
    expect(scaleQuantity(1, 4, 2)).toBe(0.5);
  });
});

describe("formatQuantity", () => {
  it("uses friendly fractions", () => {
    expect(formatQuantity(0.5)).toBe("1/2");
    expect(formatQuantity(1.25)).toBe("1 1/4");
  });
});

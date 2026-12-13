/**
 * units.test.js
 * Checks unit normalization, compatibility, scaling, and fraction helpers.
 */

import { describe, expect, it } from "vitest";
import {
  formatQuantity,
  normalizeUnit,
  parseQuantity,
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

describe("parseQuantity", () => {
  it("parses simple and mixed fractions", () => {
    expect(parseQuantity("1/3")).toBeCloseTo(1 / 3);
    expect(parseQuantity("1 1/2")).toBe(1.5);
    expect(parseQuantity("1-1/2")).toBe(1.5);
    expect(parseQuantity("2/3")).toBeCloseTo(2 / 3);
    expect(parseQuantity("3/4")).toBe(0.75);
  });

  it("parses unicode fractions", () => {
    expect(parseQuantity("½")).toBe(0.5);
    expect(parseQuantity("⅓")).toBeCloseTo(1 / 3);
    expect(parseQuantity("1½")).toBe(1.5);
  });

  it("parses decimals and whole numbers", () => {
    expect(parseQuantity("0.25")).toBe(0.25);
    expect(parseQuantity("0.5")).toBe(0.5);
    expect(parseQuantity("2")).toBe(2);
    expect(parseQuantity(2)).toBe(2);
  });

  it("treats empty as blank and rejects invalid input", () => {
    expect(parseQuantity("")).toBe("");
    expect(parseQuantity("   ")).toBe("");
    expect(parseQuantity(null)).toBe("");
    expect(parseQuantity("1/0")).toBeNull();
    expect(parseQuantity("abc")).toBeNull();
    expect(parseQuantity("1/2/3")).toBeNull();
  });
});

describe("formatQuantity", () => {
  it("uses friendly fractions", () => {
    expect(formatQuantity(0.5)).toBe("1/2");
    expect(formatQuantity(1.25)).toBe("1 1/4");
    expect(formatQuantity(1 / 3)).toBe("1/3");
    expect(formatQuantity(2 / 3)).toBe("2/3");
    expect(formatQuantity(0.25)).toBe("1/4");
    expect(formatQuantity(0.75)).toBe("3/4");
    expect(formatQuantity(0.125)).toBe("1/8");
    expect(formatQuantity(1.5)).toBe("1 1/2");
    expect(formatQuantity(2)).toBe("2");
  });

  it("formats fraction strings and leaves clean decimals", () => {
    expect(formatQuantity("1/3")).toBe("1/3");
    expect(formatQuantity(0.4)).toBe("0.4");
    expect(formatQuantity("")).toBe("");
  });
});

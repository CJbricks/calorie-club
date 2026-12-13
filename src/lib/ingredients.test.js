/**
 * ingredients.test.js
 * Ingredient scaling and combining for the shopping list.
 */

import { describe, expect, it } from "vitest";
import {
  combineIngredients,
  formatIngredientLine,
  scaleIngredients,
} from "@/lib/ingredients";

describe("scaleIngredients", () => {
  it("doubles quantities when servings double", () => {
    const scaled = scaleIngredients(
      [
        { quantity: 1, unit: "cup", item: "rice" },
        { quantity: 2, unit: "tbsp", item: "oil" },
      ],
      2,
      4,
    );
    expect(scaled[0].quantity).toBe(2);
    expect(scaled[1].quantity).toBe(4);
  });
});

describe("combineIngredients", () => {
  it("merges same item with compatible units", () => {
    const combined = combineIngredients([
      { quantity: 1, unit: "cup", item: "Milk" },
      { quantity: 0.5, unit: "cup", item: "milk" },
      { quantity: 2, unit: "tbsp", item: "Milk" },
    ]);
    expect(combined).toHaveLength(1);
    expect(combined[0].item.toLowerCase()).toBe("milk");
    // 1 cup + 0.5 cup + 2 tbsp (1/8 cup) = 1.625 cups
    expect(combined[0].quantity).toBeGreaterThan(1.5);
    expect(combined[0].unit).toBe("cup");
  });

  it("keeps incompatible units separate", () => {
    const combined = combineIngredients([
      { quantity: 1, unit: "lb", item: "chicken" },
      { quantity: 2, unit: "cups", item: "chicken" },
    ]);
    expect(combined).toHaveLength(2);
  });

  it("merges package aliases for the same item", () => {
    const combined = combineIngredients([
      { quantity: 1, unit: "package", item: "cream cheese" },
      { quantity: 2, unit: "pkgs", item: "Cream Cheese" },
      { quantity: 1, unit: "pkg", item: "cream cheese" },
    ]);
    expect(combined).toHaveLength(1);
    expect(combined[0].quantity).toBe(4);
    expect(combined[0].unit).toBe("package");
  });

  it("merges no-quantity seasoning lines", () => {
    const combined = combineIngredients([
      { quantity: "", unit: "", item: "salt", note: "to taste" },
      { quantity: "", unit: "", item: "Salt", note: "pinch" },
    ]);
    expect(combined).toHaveLength(1);
    expect(combined[0].note).toContain("to taste");
  });
});

describe("formatIngredientLine", () => {
  it("builds a readable line", () => {
    expect(
      formatIngredientLine({ quantity: 2, unit: "cups", item: "flour", note: "sifted" }),
    ).toBe("2 cup flour (sifted)");
  });
});

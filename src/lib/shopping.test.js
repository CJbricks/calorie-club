/**
 * shopping.test.js
 * Shopping list generation, section guessing, and text export.
 */

import { describe, expect, it } from "vitest";
import {
  buildShoppingList,
  clearCurrentShoppingList,
  groupBySection,
  guessSection,
  mergeShoppingState,
  shoppingListHasItems,
  shoppingListToText,
} from "@/lib/shopping";

const recipes = [
  {
    id: "r1",
    title: "Pasta Night",
    servings: 2,
    ingredients: [
      { quantity: 8, unit: "oz", item: "pasta" },
      { quantity: 1, unit: "cup", item: "milk" },
      { quantity: 2, unit: "cups", item: "spinach" },
    ],
  },
  {
    id: "r2",
    title: "Eggs",
    servings: 1,
    ingredients: [{ quantity: 2, unit: "", item: "eggs" }],
  },
];

describe("guessSection", () => {
  it("classifies common ingredients", () => {
    expect(guessSection("baby spinach")).toBe("produce");
    expect(guessSection("chicken thighs")).toBe("meat");
    expect(guessSection("whole milk")).toBe("dairy");
    expect(guessSection("all-purpose flour")).toBe("pantry");
    expect(guessSection("frozen peas")).toBe("frozen");
    expect(guessSection("mystery thing")).toBe("other");
  });
});

describe("buildShoppingList", () => {
  it("scales and combines across meal entries", () => {
    const list = buildShoppingList(
      [
        { recipeId: "r1", servings: 4, date: "2026-12-08" },
        { recipeId: "r1", servings: 2, date: "2026-12-09" },
      ],
      recipes,
    );
    const milk = list.find((i) => i.item.toLowerCase() === "milk");
    // 1 cup for 2 servings -> *2 for 4 servings = 2, plus another 1 = 3 cups
    expect(milk.quantity).toBe(3);
    expect(milk.section).toBe("dairy");
    const spinach = list.find((i) => i.item.toLowerCase() === "spinach");
    expect(spinach.section).toBe("produce");
  });

  it("respects section overrides", () => {
    const list = buildShoppingList([{ recipeId: "r2", servings: 1 }], recipes, {
      sectionOverrides: { eggs: "pantry" },
    });
    expect(list[0].section).toBe("pantry");
  });
});

describe("groupBySection", () => {
  it("orders sections and drops empties", () => {
    const groups = groupBySection([
      { item: "milk", section: "dairy" },
      { item: "apple", section: "produce" },
      { item: "flour", section: "pantry" },
    ]);
    expect(groups.map((g) => g.id)).toEqual(["produce", "dairy", "pantry"]);
  });
});

describe("shoppingListToText", () => {
  it("renders unchecked items as plain text", () => {
    const text = shoppingListToText([
      { item: "milk", quantity: 1, unit: "cup", section: "dairy", checked: false },
      { item: "done", quantity: 1, unit: "", section: "other", checked: true },
    ]);
    expect(text).toContain("DAIRY");
    expect(text).toContain("milk");
    expect(text).not.toContain("done");
  });
});

describe("clearCurrentShoppingList", () => {
  it("blanks checks, manuals, and plan rows without touching saved lists or range", () => {
    const generated = buildShoppingList([{ recipeId: "r1", servings: 2 }], recipes);
    const shopping = {
      rangeStart: "2026-12-08",
      rangeEnd: "2026-12-14",
      checkedKeys: [generated[0].key || "x"],
      manualItems: [{ id: "m1", key: "manual-m1", item: "paper towels", section: "other" }],
      sectionOverrides: { milk: "pantry" },
      savedLists: [{ id: "list-1", text: "keep me" }],
      suppressPlanItems: false,
    };

    const before = mergeShoppingState(generated, shopping);
    expect(shoppingListHasItems(before)).toBe(true);

    const cleared = clearCurrentShoppingList(shopping);
    expect(cleared.checkedKeys).toEqual([]);
    expect(cleared.manualItems).toEqual([]);
    expect(cleared.sectionOverrides).toEqual({});
    expect(cleared.suppressPlanItems).toBe(true);
    expect(cleared.rangeStart).toBe("2026-12-08");
    expect(cleared.rangeEnd).toBe("2026-12-14");
    expect(cleared.savedLists).toEqual([{ id: "list-1", text: "keep me" }]);

    const after = mergeShoppingState(generated, cleared);
    expect(after).toEqual([]);
    expect(shoppingListHasItems(after)).toBe(false);
  });
});

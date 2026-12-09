/**
 * shopping.js
 * Build a shopping list from meal-plan entries: scale each recipe's
 * ingredients by planned servings, combine like items, and guess a
 * store section from simple keyword rules (editable later in the UI).
 */

import { STORE_SECTIONS } from "@/lib/constants";
import { combineIngredients, scaleIngredients } from "@/lib/ingredients";
import { formatQuantity, normalizeUnit } from "@/lib/units";

const SECTION_KEYWORDS = {
  produce: [
    "lettuce",
    "tomato",
    "onion",
    "garlic",
    "potato",
    "carrot",
    "celery",
    "pepper",
    "spinach",
    "kale",
    "broccoli",
    "cucumber",
    "avocado",
    "lemon",
    "lime",
    "apple",
    "banana",
    "berry",
    "berries",
    "herb",
    "cilantro",
    "parsley",
    "basil",
    "ginger",
    "mushroom",
    "zucchini",
    "squash",
    "cabbage",
    "corn",
    "fruit",
    "salad",
  ],
  meat: [
    "chicken",
    "beef",
    "pork",
    "turkey",
    "lamb",
    "bacon",
    "sausage",
    "steak",
    "ground",
    "fish",
    "salmon",
    "tuna",
    "shrimp",
    "seafood",
    "ham",
  ],
  dairy: [
    "milk",
    "cream",
    "butter",
    "cheese",
    "yogurt",
    "egg",
    "eggs",
    "sour cream",
    "half-and-half",
  ],
  frozen: ["frozen", "ice cream", "popsicle"],
  pantry: [
    "flour",
    "sugar",
    "salt",
    "pepper",
    "oil",
    "vinegar",
    "rice",
    "pasta",
    "noodle",
    "bean",
    "lentil",
    "broth",
    "stock",
    "sauce",
    "spice",
    "cumin",
    "paprika",
    "cinnamon",
    "vanilla",
    "baking",
    "honey",
    "maple",
    "soy",
    "mustard",
    "ketchup",
    "mayo",
    "can",
    "canned",
    "bread",
    "tortilla",
    "oat",
    "cereal",
  ],
};

/**
 * Guess a store section from an ingredient name.
 * Returns one of STORE_SECTIONS ids; defaults to "other".
 */
export function guessSection(itemName) {
  const text = String(itemName || "").toLowerCase();
  if (!text) return "other";
  for (const [section, words] of Object.entries(SECTION_KEYWORDS)) {
    if (words.some((w) => text.includes(w))) return section;
  }
  return "other";
}

/**
 * Build shopping rows from meal-plan entries + recipe map.
 *
 * @param {Array} entries - meal plan rows with { recipeId, servings?, date, mealSlot }
 * @param {Record<string, object>|Array} recipes - recipes by id or array
 * @param {object} [options]
 * @param {Record<string, string>} [options.sectionOverrides] - itemKey -> section
 * @returns {Array} shopping items grouped-ready
 */
export function buildShoppingList(entries, recipes, options = {}) {
  const recipeMap = Array.isArray(recipes)
    ? Object.fromEntries(recipes.map((r) => [r.id, r]))
    : recipes || {};
  const overrides = options.sectionOverrides || {};
  const scaled = [];

  for (const entry of entries || []) {
    const recipe = recipeMap[entry.recipeId];
    if (!recipe) continue;
    const plannedServings = Number(entry.servings) || Number(recipe.servings) || 1;
    const baseServings = Number(recipe.servings) || 1;
    const ings = scaleIngredients(recipe.ingredients, baseServings, plannedServings);
    for (const ing of ings) {
      scaled.push({
        ...ing,
        source: `${recipe.title}${entry.date ? ` (${entry.date})` : ""}`,
      });
    }
  }

  const combined = combineIngredients(scaled);
  return combined.map((row, index) => {
    const itemKey = String(row.item || "")
      .trim()
      .toLowerCase();
    const section = overrides[itemKey] || guessSection(row.item);
    return {
      id: `shop-${index}-${itemKey}`,
      item: row.item,
      quantity: row.quantity,
      unit: row.unit,
      note: row.note,
      section,
      sources: row.sources || [],
      checked: false,
      manual: false,
    };
  });
}

/** Group shopping items by store section, preserving section order. */
export function groupBySection(items) {
  const byId = Object.fromEntries(STORE_SECTIONS.map((s) => [s.id, []]));
  for (const item of items || []) {
    const section = byId[item.section] ? item.section : "other";
    byId[section].push(item);
  }
  return STORE_SECTIONS.map((s) => ({
    ...s,
    items: byId[s.id],
  })).filter((g) => g.items.length > 0);
}

/** Plain-text list for share/copy. */
export function shoppingListToText(items) {
  const groups = groupBySection(items.filter((i) => !i.checked));
  if (groups.length === 0) return "Shopping list is empty (or everything is checked off).";
  const lines = ["Shopping list", ""];
  for (const group of groups) {
    lines.push(group.label.toUpperCase());
    for (const item of group.items) {
      const qty = formatQuantity(item.quantity);
      const unit = normalizeUnit(item.unit);
      const left = [qty, unit, item.item].filter(Boolean).join(" ");
      lines.push(`- ${left}${item.note ? ` (${item.note})` : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

/** Merge generated items with saved checkoffs, manual rows, and section edits. */
export function mergeShoppingState(generated, saved = {}) {
  const checked = new Set(saved.checkedKeys || []);
  const sections = saved.sectionOverrides || {};
  const manuals = saved.manualItems || [];
  // After Clear, hide plan-derived rows until "Build list from plan".
  const fromPlan = saved.suppressPlanItems
    ? []
    : generated.map((item) => {
        const key = itemKey(item);
        return {
          ...item,
          section: sections[key] || item.section,
          checked: checked.has(key),
          key,
        };
      });

  const manualRows = manuals.map((m) => ({
    ...m,
    key: m.key || `manual-${m.id}`,
    manual: true,
    checked: checked.has(m.key || `manual-${m.id}`),
  }));

  return [...fromPlan, ...manualRows];
}

/**
 * Blank the current shopping list workspace without touching recipes,
 * meal plan entries, date range, or saved-in-app list copies.
 */
export function clearCurrentShoppingList(shopping = {}) {
  return {
    ...shopping,
    checkedKeys: [],
    manualItems: [],
    sectionOverrides: {},
    suppressPlanItems: true,
  };
}

/** True when the on-screen shopping list has at least one row. */
export function shoppingListHasItems(items) {
  return Array.isArray(items) && items.length > 0;
}

export function itemKey(item) {
  if (item.key) return item.key;
  if (item.manual) return `manual-${item.id}`;
  return `${normalizeUnit(item.unit)}|${String(item.item || "")
    .trim()
    .toLowerCase()}`;
}

/**
 * constants.js
 * Shared labels and enums used across the app: meal slots, the four
 * Recipe Book categories, store sections, and common cooking units.
 */

export const MEAL_SLOTS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
];

/** The four main Recipe Book categories (a recipe can have several). */
export const RECIPE_CATEGORIES = [
  { id: "breakfast", label: "Breakfast" },
  { id: "dinner", label: "Dinner" },
  { id: "desserts", label: "Desserts" },
  { id: "quick", label: "Quick Meal Ideas" },
];

export const STORE_SECTIONS = [
  { id: "produce", label: "Produce" },
  { id: "meat", label: "Meat" },
  { id: "dairy", label: "Dairy" },
  { id: "pantry", label: "Pantry" },
  { id: "frozen", label: "Frozen" },
  { id: "other", label: "Other" },
];

export const COMMON_UNITS = [
  "",
  "tsp",
  "tbsp",
  "cup",
  "cups",
  "oz",
  "lb",
  "g",
  "kg",
  "ml",
  "l",
  "clove",
  "cloves",
  "can",
  "cans",
  "piece",
  "pieces",
  "pinch",
  "bunch",
  "package",
  "packages",
];

/** Cuisine / vibe options for the "Try Something New" quiz. */
export const CUISINE_VIBES = [
  { id: "mexican", label: "Mexican" },
  { id: "italian", label: "Italian" },
  { id: "asian", label: "Asian" },
  { id: "comfort", label: "Comfort" },
  { id: "healthy", label: "Healthy" },
  { id: "surprise", label: "Surprise me" },
];

export const TIME_OPTIONS = [
  { id: "under20", label: "Under 20 min", query: "quick 20 minute" },
  { id: "30to45", label: "30–45 min", query: "30 minute" },
  { id: "hourPlus", label: "An hour+", query: "" },
];

export const DATA_VERSION = 1;

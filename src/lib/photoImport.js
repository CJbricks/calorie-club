/**
 * photoImport.js
 * Vision-model recipe extraction: zod schema + mapping into the same
 * Calorie Club draft shape used by link / paste import.
 */

import { z } from "zod";
import { parseIngredientLine } from "@/lib/parseIngredientLine";
import { normalizeOvenTempUnit } from "@/lib/recipeMeta";

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Structured output schema for recipe photos (cookbook pages, cards, screenshots). */
export const photoRecipeSchema = z.object({
  foundRecipe: z
    .boolean()
    .describe("True only when the photo(s) clearly show a cookable recipe."),
  title: z.string().default("").describe("Recipe title if visible."),
  servings: z
    .number()
    .nullable()
    .optional()
    .describe("Yield / servings if stated; otherwise null."),
  prepMinutes: z.number().nullable().optional().describe("Prep time in minutes."),
  cookMinutes: z.number().nullable().optional().describe("Cook / bake time in minutes."),
  ovenTemp: z.number().nullable().optional().describe("Oven temperature number if stated."),
  ovenTempUnit: z
    .enum(["F", "C"])
    .nullable()
    .optional()
    .describe("F or C when an oven temperature is present."),
  ingredients: z
    .array(z.string())
    .default([])
    .describe("Ingredient lines exactly as written (quantity + item)."),
  steps: z
    .array(z.string())
    .default([])
    .describe("Cooking steps / directions in order."),
  notes: z
    .string()
    .default("")
    .describe("Headnotes, tips, or prep notes if visible."),
  book: z
    .string()
    .default("")
    .describe("Cookbook or source book title if visible (e.g. Dessert Person)."),
  page: z
    .string()
    .default("")
    .describe("Page number if visible (e.g. 112 or p. 112)."),
});

export const DEFAULT_PHOTO_IMPORT_MODEL = "google/gemini-2.5-flash";
export const PHOTO_IMPORT_DAILY_LIMIT = 25;
export const PHOTO_IMPORT_MAX_IMAGES = 4;

export function resolvePhotoImportModel(env = process.env) {
  const raw = String(env?.PHOTO_IMPORT_MODEL || "").trim();
  return raw || DEFAULT_PHOTO_IMPORT_MODEL;
}

function asMinutes(value) {
  if (value == null || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

function asServings(value) {
  if (value == null || value === "") return 4;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 4;
  return Math.round(n);
}

function guessCategories({ title, notes, cookMinutes }) {
  const blob = `${title} ${notes}`.toLowerCase();
  const cats = [];
  if (/breakfast|brunch|pancake|waffle|oatmeal|muffin|egg/.test(blob)) cats.push("breakfast");
  if (/dessert|cake|cookie|brownie|pie|ice cream|cupcake|sweet|lemon olive oil/.test(blob)) {
    cats.push("desserts");
  }
  if (cookMinutes > 0 && cookMinutes <= 25) cats.push("quick");
  if (
    /dinner|chicken|beef|pasta|taco|stew|roast|soup|salad/.test(blob) ||
    cats.length === 0
  ) {
    cats.push("dinner");
  }
  return [...new Set(cats)];
}

function cleanPage(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const match = raw.match(/\d+[a-zA-Z]?/);
  return match ? match[0] : raw.slice(0, 32);
}

/**
 * Map vision structured output → app recipe draft (no id / timestamps).
 * Throws a friendly Error when the model reports no recipe.
 */
export function mapPhotoRecipeToApp(raw) {
  const parsed = photoRecipeSchema.parse(raw || {});
  if (!parsed.foundRecipe) {
    throw new Error(
      "No recipe found in those photos. Try clearer shots of the ingredients and steps, or use Paste text instead.",
    );
  }

  const ingredientLines = (parsed.ingredients || [])
    .map((line) => String(line || "").trim())
    .filter(Boolean);
  const stepTexts = (parsed.steps || [])
    .map((line) => String(line || "").trim())
    .filter(Boolean);

  if (!parsed.title && ingredientLines.length === 0 && stepTexts.length === 0) {
    throw new Error(
      "No recipe found in those photos. Try Paste text instead.",
    );
  }

  const cookMinutes = asMinutes(parsed.cookMinutes);
  const prepMinutes = asMinutes(parsed.prepMinutes);
  const ovenTempRaw =
    parsed.ovenTemp == null || parsed.ovenTemp === ""
      ? ""
      : Number(parsed.ovenTemp);
  const ovenTemp =
    ovenTempRaw === "" || !Number.isFinite(ovenTempRaw) ? "" : ovenTempRaw;
  const notes = String(parsed.notes || "").trim();
  const title = String(parsed.title || "").trim() || "Imported recipe";

  const ingredients = ingredientLines.map((line) => {
    const lineParsed = parseIngredientLine(line);
    return {
      id: newId("ing"),
      quantity: lineParsed.quantity,
      unit: lineParsed.unit,
      item: lineParsed.item || line,
      note: lineParsed.note,
    };
  });

  const steps = stepTexts.map((text) => ({ id: newId("step"), text }));

  return {
    title,
    categories: guessCategories({ title, notes, cookMinutes }),
    tags: [],
    sourceUrl: "",
    sourceName: "",
    book: String(parsed.book || "").trim(),
    page: cleanPage(parsed.page),
    servings: asServings(parsed.servings),
    prepMinutes,
    cookMinutes,
    ovenTemp,
    ovenTempUnit: normalizeOvenTempUnit(parsed.ovenTempUnit || "F"),
    caloriesPerServing: "",
    photoDataUrl: "",
    prepNotes: notes.length < 600 ? notes : notes.slice(0, 600),
    ingredients: ingredients.length
      ? ingredients
      : [{ id: newId("ing"), quantity: "", unit: "", item: "", note: "" }],
    steps: steps.length ? steps : [{ id: newId("step"), text: "" }],
    isFavorite: false,
    isSample: false,
  };
}

/** System prompt for the vision model. */
export const PHOTO_IMPORT_SYSTEM_PROMPT = `You extract cookable recipes from photos of cookbook pages, recipe cards, handwritten notes, or phone screenshots.

Rules:
- Set foundRecipe to true only when you can read a real recipe (ingredients and/or steps).
- Prefer the exact wording on the page for ingredients and steps.
- If several photos are provided, merge them into one recipe (for example ingredients page + steps page).
- Capture book title and page number when visible.
- Oven temperature: number plus F or C when stated.
- Times: convert to whole minutes.
- Never invent a full recipe when the photo is blank, unreadable, or unrelated.
- Do not include nutritional marketing fluff as ingredients.`;

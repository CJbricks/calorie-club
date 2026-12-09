/**
 * recipeImport.js
 * Extract schema.org Recipe data from HTML (JSON-LD first, light
 * microdata fallback) and map it into Calorie Club's recipe shape.
 */

import { durationToMinutes } from "@/lib/iso8601";
import { parseIngredientLine } from "@/lib/parseIngredientLine";
import { normalizeOvenTempUnit } from "@/lib/recipeMeta";

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function textOf(value) {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  if (typeof value === "object") {
    if (typeof value.text === "string") return value.text.trim();
    if (typeof value.name === "string") return value.name.trim();
    if (typeof value["@value"] === "string") return value["@value"].trim();
  }
  return "";
}

function typeList(node) {
  return asArray(node?.["@type"]).map((t) => String(t).toLowerCase());
}

function isRecipeNode(node) {
  return typeList(node).some((t) => t === "recipe" || t.endsWith("/recipe"));
}

function walkJsonLd(node, out = []) {
  if (!node) return out;
  if (Array.isArray(node)) {
    node.forEach((n) => walkJsonLd(n, out));
    return out;
  }
  if (typeof node !== "object") return out;
  if (isRecipeNode(node)) out.push(node);
  if (node["@graph"]) walkJsonLd(node["@graph"], out);
  return out;
}

function extractJsonLdObjects(html) {
  const objects = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) {
    const raw = match[1].trim();
    if (!raw) continue;
    try {
      objects.push(JSON.parse(raw));
    } catch {
      // Some sites leave trailing commas — try a light cleanup.
      try {
        objects.push(JSON.parse(raw.replace(/,\s*([}\]])/g, "$1")));
      } catch {
        // ignore bad blocks
      }
    }
  }
  return objects;
}

function extractInstructions(recipe) {
  const steps = [];
  const pushStep = (text) => {
    const t = textOf(text);
    if (t) steps.push(t);
  };

  const walk = (node) => {
    for (const item of asArray(node)) {
      if (!item) continue;
      if (typeof item === "string") {
        pushStep(item);
        continue;
      }
      const types = typeList(item);
      if (types.some((t) => t.includes("howtosection"))) {
        walk(item.itemListElement || item.steps || item.supply);
        continue;
      }
      if (types.some((t) => t.includes("howtostep") || t.includes("howtodirection"))) {
        pushStep(item.text || item.name || item);
        continue;
      }
      if (item.itemListElement) {
        walk(item.itemListElement);
        continue;
      }
      pushStep(item.text || item.name || item);
    }
  };

  walk(recipe.recipeInstructions);
  return steps;
}

function extractIngredients(recipe) {
  return asArray(recipe.recipeIngredient || recipe.ingredients)
    .map((line) => textOf(line))
    .filter(Boolean);
}

function extractYieldServings(recipe) {
  const yieldValue = recipe.recipeYield ?? recipe.yield;
  for (const item of asArray(yieldValue)) {
    const text = textOf(item);
    const num = Number(typeof item === "number" ? item : text.match(/\d+(\.\d+)?/)?.[0]);
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  return 4;
}

function extractCalories(recipe) {
  const nutrition = recipe.nutrition;
  if (!nutrition) return "";
  const nodes = asArray(nutrition);
  for (const node of nodes) {
    const cal = textOf(node.calories ?? node.calorie);
    const num = Number(String(cal).replace(/[^\d.]/g, ""));
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  return "";
}

function extractOvenTemp(texts) {
  const blob = texts.join("\n");
  const match = blob.match(
    /(\d{2,3})\s*(?:°|degrees?)?\s*(F|C|fahrenheit|celsius)\b/i,
  );
  if (!match) return { ovenTemp: "", ovenTempUnit: "F" };
  const unitRaw = match[2].toLowerCase();
  const unit = unitRaw.startsWith("c") ? "C" : "F";
  return { ovenTemp: Number(match[1]), ovenTempUnit: normalizeOvenTempUnit(unit) };
}

function guessCategories({ title, description, cookMinutes, keywords }) {
  const blob = `${title} ${description} ${keywords}`.toLowerCase();
  const cats = [];
  if (/breakfast|brunch|pancake|waffle|oatmeal|muffin|egg/.test(blob)) cats.push("breakfast");
  if (/dessert|cake|cookie|brownie|pie|ice cream|cupcake|sweet/.test(blob)) cats.push("desserts");
  if (cookMinutes > 0 && cookMinutes <= 25) cats.push("quick");
  if (/dinner|chicken|beef|pasta|taco|stew|roast|soup|salad/.test(blob) || cats.length === 0) {
    cats.push("dinner");
  }
  return [...new Set(cats)];
}

function siteNameFromUrl(urlString) {
  try {
    const host = new URL(urlString).hostname.replace(/^www\./, "");
    const base = host.split(".")[0] || host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return "";
  }
}

function siteNameFromHtml(html, fallbackUrl) {
  const og = html.match(
    /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
  );
  if (og?.[1]) return og[1].trim();
  const appli = html.match(
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i,
  );
  if (appli?.[1]) return appli[1].trim();
  return siteNameFromUrl(fallbackUrl);
}

/** Very small microdata fallback for itemprop="recipeIngredient" / recipeInstructions. */
export function extractMicrodataRecipe(html) {
  if (!/itemtype=["'][^"']*Recipe["']/i.test(html)) return null;
  const name =
    html.match(/itemprop=["']name["'][^>]*>([^<]+)</i)?.[1]?.trim() ||
    html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim() ||
    "";
  const ingredients = [];
  const ingRe = /itemprop=["']recipeIngredient["'][^>]*>([^<]+)</gi;
  let m;
  while ((m = ingRe.exec(html))) ingredients.push(m[1].trim());
  const steps = [];
  const stepRe = /itemprop=["']recipeInstructions["'][^>]*>([\s\S]*?)<\/(?:div|p|li|span)>/gi;
  while ((m = stepRe.exec(html))) {
    const text = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (text) steps.push(text);
  }
  if (!name && ingredients.length === 0) return null;
  return {
    name,
    recipeIngredient: ingredients,
    recipeInstructions: steps,
  };
}

export function findRecipeInHtml(html) {
  const recipes = [];
  for (const obj of extractJsonLdObjects(html)) {
    walkJsonLd(obj, recipes);
  }
  if (recipes.length) return recipes[0];
  return extractMicrodataRecipe(html);
}

/**
 * Map a schema.org Recipe node (+ page meta) into our app recipe fields
 * (without id / timestamps — caller adds those).
 */
export function mapSchemaRecipeToApp(recipe, { sourceUrl = "", sourceName = "" } = {}) {
  const title = textOf(recipe.name) || textOf(recipe.headline) || "Imported recipe";
  const description = textOf(recipe.description);
  const ingredientLines = extractIngredients(recipe);
  const stepTexts = extractInstructions(recipe);
  const cookMinutes =
    durationToMinutes(recipe.cookTime) ||
    durationToMinutes(recipe.totalTime) ||
    durationToMinutes(recipe.prepTime);
  const prepMinutes = durationToMinutes(recipe.prepTime);
  const keywords = asArray(recipe.keywords)
    .map((k) => textOf(k))
    .filter(Boolean)
    .join(", ");
  const { ovenTemp, ovenTempUnit } = extractOvenTemp([
    ...stepTexts,
    description,
    textOf(recipe.cookingMethod),
  ]);

  const ingredients = ingredientLines.map((line) => {
    const parsed = parseIngredientLine(line);
    return {
      id: newId("ing"),
      quantity: parsed.quantity,
      unit: parsed.unit,
      item: parsed.item || line,
      note: parsed.note,
    };
  });

  const steps = stepTexts.map((text) => ({ id: newId("step"), text }));

  return {
    title,
    categories: guessCategories({ title, description, cookMinutes, keywords }),
    tags: [],
    sourceUrl,
    sourceName: sourceName || siteNameFromUrl(sourceUrl),
    servings: extractYieldServings(recipe),
    prepMinutes,
    cookMinutes,
    ovenTemp,
    ovenTempUnit,
    caloriesPerServing: extractCalories(recipe),
    photoDataUrl: "",
    prepNotes: description && description.length < 400 ? description : "",
    ingredients: ingredients.length
      ? ingredients
      : [{ id: newId("ing"), quantity: "", unit: "", item: "", note: "" }],
    steps: steps.length ? steps : [{ id: newId("step"), text: "" }],
    isFavorite: false,
    isSample: false,
  };
}

/**
 * Full HTML → app recipe draft (no id). Throws friendly Error when no recipe.
 */
export function importRecipeFromHtml(html, pageUrl) {
  const node = findRecipeInHtml(html);
  if (!node) {
    throw new Error(
      "No recipe found on that page. Try another link, or type the recipe in (photo import comes later).",
    );
  }
  return mapSchemaRecipeToApp(node, {
    sourceUrl: pageUrl,
    sourceName: siteNameFromHtml(html, pageUrl),
  });
}

const SECTION_HEADING =
  /^(?:#{1,6}\s*)?(?:\*\*)?(ingredients?|instructions?|directions?|method|steps?|preparation|how\s+to(?:\s+make)?)(?:\*\*)?\s*:?\s*$/i;

function stripMarkdownDecor(line) {
  return String(line || "")
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .trim();
}

const UNICODE_FRACTIONS = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

function normalizeUnicodeFractions(text) {
  return String(text || "").replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g, (ch) => {
    const frac = UNICODE_FRACTIONS[ch];
    return frac ? ` ${frac}` : ch;
  });
}

/** Clean a bullet / checkbox ingredient line from reader markdown or paste. */
export function cleanPastedIngredientLine(line) {
  let text = stripMarkdownDecor(line);
  text = text
    .replace(/^[-*•‣▪︎]+?\s*/u, "")
    .replace(/^[▢□☐]\s*/u, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/\(\$[^)]*\)\*?/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // "1¼ cup(200 g)all purpose flour" → "1 1/4 cup all purpose flour"
  text = text.replace(/([a-zA-Z)])\(/g, "$1 (").replace(/\)(?=[A-Za-z])/g, ") ");
  text = text.replace(/\(\s*[\d.,]+\s*[a-zA-Z]+\s*\)/g, "");
  text = normalizeUnicodeFractions(text).replace(/\s+/g, " ").trim();
  return text;
}

function looksLikeIngredientLine(line) {
  const cleaned = cleanPastedIngredientLine(line);
  if (!cleaned || cleaned.length > 180) return false;
  if (/^(serves|servings|yield|prep|cook|total|time|print|save|jump)\b/i.test(cleaned)) {
    return false;
  }
  if (/^(gather|make a well|mix|knead|transfer|bring|add|heat|preheat|combine)\b/i.test(cleaned)) {
    // Instruction-ish — only treat as ingredient if it starts with a quantity.
    return /^(\d|¼|½|¾|⅓|⅔)/.test(cleaned);
  }
  return (
    /^(\d|¼|½|¾|⅓|⅔)/.test(cleaned) ||
    /\b(cups?|tbsp|tsp|tablespoons?|teaspoons?|ounces?|oz|pounds?|lbs?|grams?|kg|ml|cloves?|pinch|package|can)\b/i.test(
      cleaned,
    )
  );
}

function looksLikeStepLine(line) {
  const cleaned = stripMarkdownDecor(line)
    .replace(/^[-*•]+?\s*/u, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
  if (!cleaned || cleaned.length < 12) return false;
  if (looksLikeIngredientLine(cleaned) && cleaned.length < 80) return false;
  return true;
}

function jinaMetaTitle(text) {
  const match = String(text || "").match(/^Title:\s*(.+)$/im);
  return match?.[1]?.replace(/\s*[•·].*$/, "").replace(/\s*Recipe\s*$/i, "").trim() || "";
}

/**
 * Parse free-form / reader markdown recipe text into a schema-like node.
 * Prefers labeled Ingredients / Instructions sections; otherwise uses
 * quantity-looking lines then the rest as steps.
 */
export function parseRecipeText(text) {
  const raw = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!raw) return null;

  // Prefer embedded JSON-LD if the user pasted full HTML.
  if (/application\/ld\+json/i.test(raw) || /itemtype=["'][^"']*Recipe["']/i.test(raw)) {
    const fromHtml = findRecipeInHtml(raw);
    if (fromHtml) return fromHtml;
  }

  const lines = raw
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^URL Source:/i.test(l) && !/^Published Time:/i.test(l) && !/^Markdown Content:\s*$/i.test(l));

  let title = jinaMetaTitle(raw);
  const ingredients = [];
  const steps = [];
  let section = "unknown";

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^Title:/i.test(line)) continue;

    const heading = line.match(SECTION_HEADING);
    if (heading) {
      const key = heading[1].toLowerCase();
      section = /^ingred/.test(key) ? "ingredients" : "steps";
      continue;
    }

    if (!title) {
      const candidate = stripMarkdownDecor(line)
        .replace(/^#+\s*/, "")
        .trim();
      if (candidate && !SECTION_HEADING.test(candidate) && candidate.length < 120) {
        title = candidate;
        continue;
      }
    }

    if (section === "ingredients") {
      if (SECTION_HEADING.test(line)) continue;
      const cleaned = cleanPastedIngredientLine(line);
      if (cleaned) ingredients.push(cleaned);
      continue;
    }

    if (section === "steps") {
      const cleaned = stripMarkdownDecor(line)
        .replace(/^[-*•]+?\s*/u, "")
        .replace(/^\d+[.)]\s+/, "")
        .trim();
      if (cleaned) steps.push(cleaned);
      continue;
    }

    if (looksLikeIngredientLine(line)) {
      ingredients.push(cleanPastedIngredientLine(line));
      section = section === "unknown" ? "ingredients-guess" : section;
      continue;
    }

    if (section === "ingredients-guess" && looksLikeStepLine(line)) {
      section = "steps";
      const cleaned = stripMarkdownDecor(line)
        .replace(/^[-*•]+?\s*/u, "")
        .replace(/^\d+[.)]\s+/, "")
        .trim();
      if (cleaned) steps.push(cleaned);
    }
  }

  if (!title && !ingredients.length) return null;
  if (!ingredients.length && !steps.length) return null;

  return {
    name: title || "Imported recipe",
    recipeIngredient: ingredients,
    recipeInstructions: steps,
  };
}

/**
 * Paste / reader-text → app recipe draft. Uses parseIngredientLine for
 * each ingredient row.
 */
export function importRecipeFromText(text, pageUrl = "") {
  const node = parseRecipeText(text);
  if (!node) {
    throw new Error(
      "Couldn’t find ingredients in that text. Paste the ingredient list (and steps if you have them).",
    );
  }
  return mapSchemaRecipeToApp(node, {
    sourceUrl: pageUrl,
    sourceName: pageUrl ? siteNameFromUrl(pageUrl) : "",
  });
}

/**
 * Import from either HTML or plain/reader text.
 */
export function importRecipeFromPage(page) {
  const text = page?.text || "";
  const pageUrl = page?.url || "";
  const contentType = page?.contentType || "";

  if (/html|xml/i.test(contentType) || /<script|<html|application\/ld\+json/i.test(text)) {
    try {
      return importRecipeFromHtml(text, pageUrl);
    } catch (err) {
      // Fall through to text parsing for reader markdown wrapped as html-ish.
      if (!/No recipe found/i.test(err?.message || "")) throw err;
    }
  }
  return importRecipeFromText(text, pageUrl);
}

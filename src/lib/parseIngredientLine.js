/**
 * parseIngredientLine.js
 * Turn a free-text ingredient string into { quantity, unit, item, note }.
 * Uses the same unit aliases as units.js. If parsing fails, the whole
 * line becomes `item` so nothing is lost.
 */

import { normalizeUnicodeFractions, normalizeUnit, parseQuantity } from "@/lib/units";

const UNIT_WORDS = [
  "teaspoons?",
  "tablespoons?",
  "tsp",
  "tbsp",
  "cups?",
  "ounces?",
  "oz",
  "pounds?",
  "lbs?",
  "lb",
  "grams?",
  "kilograms?",
  "kg",
  "g",
  "milliliters?",
  "liters?",
  "litres?",
  "ml",
  "l",
  "cloves?",
  "pieces?",
  "cans?",
  "pinches?",
  "bunches?",
  "packages?",
  "pkgs?",
];

// Include "1-1/2" as a mixed qty (not a 1–2 range) before plain digits.
const QTY_RE =
  /^(\d+\s+\d+\/\d+|\d+-\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+)(?:\s*-\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+))?/;
const UNIT_RE = new RegExp(`^(${UNIT_WORDS.join("|")})\\b`, "i");

/**
 * @param {string} line
 * @returns {{ quantity: number|"", unit: string, item: string, note: string, raw: string }}
 */
export function parseIngredientLine(line) {
  const raw = String(line || "").replace(/\s+/g, " ").trim();
  if (!raw) {
    return { quantity: "", unit: "", item: "", note: "", raw: "" };
  }

  let rest = normalizeUnicodeFractions(raw).replace(/\s+/g, " ").trim();
  let quantity = "";
  let unit = "";

  const qtyMatch = rest.match(QTY_RE);
  if (qtyMatch) {
    const a = parseQuantity(qtyMatch[1]);
    const b = qtyMatch[2] != null ? parseQuantity(qtyMatch[2]) : null;
    if (a !== "" && a != null) {
      quantity = b !== "" && b != null ? (a + b) / 2 : a;
      rest = rest.slice(qtyMatch[0].length).trim();
    }
  }

  const unitMatch = rest.match(UNIT_RE);
  if (unitMatch) {
    unit = normalizeUnit(unitMatch[1]);
    rest = rest.slice(unitMatch[0].length).trim();
  }

  // Split trailing note after comma or parentheses.
  let item = rest;
  let note = "";
  const paren = rest.match(/^(.*?)[\s]*\((.+)\)\s*$/);
  if (paren && paren[1].trim()) {
    item = paren[1].trim();
    note = paren[2].trim();
  } else {
    const comma = rest.match(/^([^,]+),\s*(.+)$/);
    if (comma && comma[1].trim().split(/\s+/).length >= 1) {
      item = comma[1].trim();
      note = comma[2].trim();
    }
  }

  if (!item) {
    return { quantity: "", unit: "", item: raw, note: "", raw };
  }

  return { quantity, unit, item, note, raw };
}

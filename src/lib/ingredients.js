/**
 * ingredients.js
 * Scale recipe ingredients and combine matching ones for the shopping
 * list. "Matching" means same item name (case-insensitive) plus a
 * compatible unit (see units.js).
 */

import {
  formatQuantity,
  fromBaseQuantity,
  normalizeUnit,
  scaleQuantity,
  toBaseQuantity,
  unitsCompatible,
} from "@/lib/units";

/** Normalize an ingredient name for grouping (lowercase, trimmed). */
export function normalizeItemName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Scale every ingredient on a recipe for a new servings count.
 * Returns new ingredient objects; does not mutate the recipe.
 */
export function scaleIngredients(ingredients, fromServings, toServings) {
  const list = Array.isArray(ingredients) ? ingredients : [];
  return list.map((ing) => ({
    ...ing,
    quantity: scaleQuantity(ing.quantity, fromServings, toServings),
  }));
}

/**
 * Format one ingredient line for display, e.g. "2 cups flour (sifted)".
 */
export function formatIngredientLine(ing) {
  const qty = formatQuantity(ing.quantity);
  const unit = normalizeUnit(ing.unit);
  const item = String(ing.item || "").trim();
  const note = String(ing.note || "").trim();
  const left = [qty, unit, item].filter(Boolean).join(" ");
  return note ? `${left} (${note})` : left;
}

/**
 * Combine a list of { quantity, unit, item, note? } into merged rows.
 * Same item + compatible unit -> summed quantity.
 * Incompatible units for the same item stay as separate rows.
 */
export function combineIngredients(ingredients) {
  const list = Array.isArray(ingredients) ? ingredients : [];
  const groups = [];

  for (const raw of list) {
    const itemKey = normalizeItemName(raw.item);
    if (!itemKey) continue;
    const quantity = Number(raw.quantity);
    const hasQty = Number.isFinite(quantity) && quantity !== 0;
    const unit = normalizeUnit(raw.unit);
    const note = String(raw.note || "").trim();

    const match = groups.find((g) => {
      if (g.itemKey !== itemKey) return false;
      // No-quantity lines (e.g. "salt to taste") only merge with other
      // no-quantity lines of the same item.
      if (!hasQty && !g.hasQty) return true;
      if (!hasQty || !g.hasQty) return false;
      return unitsCompatible(g.unit, unit);
    });

    if (!match) {
      groups.push({
        itemKey,
        item: String(raw.item || "").trim(),
        quantity: hasQty ? quantity : null,
        unit,
        hasQty,
        notes: note ? [note] : [],
        sources: raw.source ? [raw.source] : [],
      });
      continue;
    }

    if (hasQty && match.hasQty) {
      const a = toBaseQuantity(match.quantity, match.unit);
      const b = toBaseQuantity(quantity, unit);
      const combined = fromBaseQuantity(a.base + b.base, a.family, match.unit || unit);
      match.quantity = combined.quantity;
      match.unit = combined.unit;
    }
    if (note && !match.notes.includes(note)) match.notes.push(note);
    if (raw.source) match.sources.push(raw.source);
  }

  return groups.map((g) => ({
    item: g.item,
    quantity: g.hasQty ? g.quantity : "",
    unit: g.unit,
    note: g.notes.join("; "),
    sources: g.sources,
  }));
}

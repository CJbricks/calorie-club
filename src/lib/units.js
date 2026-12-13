/**
 * units.js
 * Tiny unit helpers so the shopping list can combine "1 cup" with
 * "1/2 cup" of the same ingredient. Only a few kitchen-friendly
 * families are supported; everything else stays as-is.
 */

const ALIASES = {
  teaspoon: "tsp",
  teaspoons: "tsp",
  tsp: "tsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  tbsp: "tbsp",
  cup: "cup",
  cups: "cup",
  ounce: "oz",
  ounces: "oz",
  oz: "oz",
  pound: "lb",
  pounds: "lb",
  lb: "lb",
  lbs: "lb",
  gram: "g",
  grams: "g",
  g: "g",
  kilogram: "kg",
  kilograms: "kg",
  kg: "kg",
  milliliter: "ml",
  milliliters: "ml",
  ml: "ml",
  liter: "l",
  liters: "l",
  litre: "l",
  litres: "l",
  l: "l",
  clove: "clove",
  cloves: "clove",
  piece: "piece",
  pieces: "piece",
  can: "can",
  cans: "can",
  pinch: "pinch",
  pinches: "pinch",
  bunch: "bunch",
  bunches: "bunch",
  package: "package",
  packages: "package",
  pkg: "package",
  pkgs: "package",
};

/** Volume family, stored internally as teaspoons. */
const TO_TSP = {
  tsp: 1,
  tbsp: 3,
  cup: 48,
};

/** Weight family, stored internally as grams. */
const TO_G = {
  g: 1,
  oz: 28.3495,
  lb: 453.592,
  kg: 1000,
};

/** Liquid metric family, stored as ml. */
const TO_ML = {
  ml: 1,
  l: 1000,
};

/** Normalize a unit string to a short canonical form, or "". */
export function normalizeUnit(unit) {
  if (!unit) return "";
  const key = String(unit).trim().toLowerCase();
  return ALIASES[key] ?? key;
}

/**
 * Are two units combinable? Same canonical unit, or both in the same
 * conversion family (volume / weight / metric liquid).
 */
export function unitsCompatible(a, b) {
  const ua = normalizeUnit(a);
  const ub = normalizeUnit(b);
  if (ua === ub) return true;
  if (!ua || !ub) return false;
  if (TO_TSP[ua] && TO_TSP[ub]) return true;
  if (TO_G[ua] && TO_G[ub]) return true;
  if (TO_ML[ua] && TO_ML[ub]) return true;
  return false;
}

/**
 * Convert quantity into a shared base for combining, plus the preferred
 * display unit (the "larger" of the two when possible).
 */
export function toBaseQuantity(quantity, unit) {
  const u = normalizeUnit(unit);
  const q = Number(quantity) || 0;
  if (TO_TSP[u]) return { base: q * TO_TSP[u], family: "volume", unit: u };
  if (TO_G[u]) return { base: q * TO_G[u], family: "weight", unit: u };
  if (TO_ML[u]) return { base: q * TO_ML[u], family: "liquid", unit: u };
  return { base: q, family: "same", unit: u };
}

/** Pick a nice display unit and quantity from a base amount. */
export function fromBaseQuantity(base, family, preferredUnit) {
  if (family === "volume") {
    if (base >= 48) return { quantity: roundNice(base / 48), unit: "cup" };
    if (base >= 3) return { quantity: roundNice(base / 3), unit: "tbsp" };
    return { quantity: roundNice(base), unit: "tsp" };
  }
  if (family === "weight") {
    if (preferredUnit === "lb" || base >= 453.592) {
      return { quantity: roundNice(base / 453.592), unit: "lb" };
    }
    if (preferredUnit === "oz" || (base >= 28.3495 && preferredUnit !== "g")) {
      return { quantity: roundNice(base / 28.3495), unit: "oz" };
    }
    if (preferredUnit === "kg" || base >= 1000) {
      return { quantity: roundNice(base / 1000), unit: "kg" };
    }
    return { quantity: roundNice(base), unit: "g" };
  }
  if (family === "liquid") {
    if (base >= 1000) return { quantity: roundNice(base / 1000), unit: "l" };
    return { quantity: roundNice(base), unit: "ml" };
  }
  return { quantity: roundNice(base), unit: preferredUnit || "" };
}

/** Round to a kitchen-friendly fraction-ish decimal. */
export function roundNice(n) {
  if (!Number.isFinite(n)) return 0;
  const rounded = Math.round(n * 100) / 100;
  // Prefer halves/quarters when close.
  const nearestQuarter = Math.round(n * 4) / 4;
  if (Math.abs(n - nearestQuarter) < 0.03) return nearestQuarter;
  return rounded;
}

/** Scale a quantity by a servings ratio. */
export function scaleQuantity(quantity, fromServings, toServings) {
  const from = Number(fromServings) || 1;
  const to = Number(toServings) || from;
  return roundNice((Number(quantity) || 0) * (to / from));
}

/** Format a quantity for display (use fractions for common kitchen values). */
export function formatQuantity(quantity) {
  const n = Number(quantity);
  if (!Number.isFinite(n) || n === 0) return "";
  const fractions = [
    [0.125, "1/8"],
    [0.25, "1/4"],
    [0.333, "1/3"],
    [0.5, "1/2"],
    [0.666, "2/3"],
    [0.75, "3/4"],
  ];
  const whole = Math.floor(n);
  const frac = n - whole;
  if (frac < 0.02) return String(whole || n);
  for (const [val, label] of fractions) {
    if (Math.abs(frac - val) < 0.03) {
      return whole ? `${whole} ${label}` : label;
    }
  }
  return String(roundNice(n));
}

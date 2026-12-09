/**
 * recipeMeta.js
 * Friendly cook-time and oven-temp helpers for forms, cards, and detail.
 */

/** Normalize °F / °C (default Fahrenheit). */
export function normalizeOvenTempUnit(unit) {
  const u = String(unit || "").trim().toUpperCase();
  return u === "C" ? "C" : "F";
}

/**
 * Format minutes as "45 min", "1 hr", or "1 hr 15 min".
 * Empty / zero returns "".
 */
export function formatCookTime(minutes) {
  if (minutes === "" || minutes == null) return "";
  const n = Number(minutes);
  if (!Number.isFinite(n) || n <= 0) return "";
  const whole = Math.round(n);
  if (whole < 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  const mins = whole % 60;
  if (mins === 0) return `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

/** Format oven temp like "350°F". Blank temp returns "". */
export function formatOvenTemp(temp, unit = "F") {
  if (temp === "" || temp == null) return "";
  const n = Number(temp);
  if (!Number.isFinite(n)) return "";
  return `${n}°${normalizeOvenTempUnit(unit)}`;
}

/** Ensure recipe carries ovenTemp fields for older data. */
export function withRecipeMetaDefaults(recipe) {
  if (!recipe || typeof recipe !== "object") return recipe;
  const ovenTemp =
    recipe.ovenTemp === "" || recipe.ovenTemp == null
      ? ""
      : Number(recipe.ovenTemp);
  return {
    ...recipe,
    ovenTemp: ovenTemp === "" || Number.isNaN(ovenTemp) ? "" : ovenTemp,
    ovenTempUnit: normalizeOvenTempUnit(recipe.ovenTempUnit),
  };
}

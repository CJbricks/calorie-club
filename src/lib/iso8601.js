/**
 * iso8601.js
 * Parse ISO-8601 durations (PT1H15M) into whole minutes for cook time.
 */

/**
 * @param {string|number|null|undefined} value
 * @returns {number} minutes (0 if unknown)
 */
export function durationToMinutes(value) {
  if (value == null || value === "") return 0;
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }
  const raw = String(value).trim();
  if (!raw) return 0;

  // Plain minutes number as string
  if (/^\d+(\.\d+)?$/.test(raw)) return Math.max(0, Math.round(Number(raw)));

  const match = raw.match(
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i,
  );
  if (!match) return 0;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  return Math.max(0, Math.round(days * 24 * 60 + hours * 60 + minutes + seconds / 60));
}

/**
 * dates.js
 * Date helpers for the meal-plan calendar. Everything is stored as a
 * local YYYY-MM-DD string so time zones do not shift a dinner to the
 * wrong day when the phone clock changes.
 */

/** Format a Date as YYYY-MM-DD in local time. */
export function toDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Parse a YYYY-MM-DD key into a local Date at midnight. */
export function fromDateKey(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Today's date key. */
export function todayKey() {
  return toDateKey(new Date());
}

/** Add (or subtract) days from a date key. */
export function addDays(key, days) {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/**
 * Monday-start week that contains the given date key.
 * Returns seven YYYY-MM-DD keys, Monday through Sunday.
 */
export function weekKeys(anchorKey) {
  const d = fromDateKey(anchorKey);
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = addDays(anchorKey, mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Inclusive list of date keys from start through end. */
export function dateRangeKeys(startKey, endKey) {
  if (startKey > endKey) return dateRangeKeys(endKey, startKey);
  const keys = [];
  let cur = startKey;
  while (cur <= endKey) {
    keys.push(cur);
    cur = addDays(cur, 1);
  }
  return keys;
}

/** Short weekday label like "Mon". */
export function weekdayShort(key) {
  return fromDateKey(key).toLocaleDateString(undefined, { weekday: "short" });
}

/** Friendly label like "Mon, Dec 9". */
export function friendlyDate(key) {
  return fromDateKey(key).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** Month grid: array of weeks (each week is 7 date keys), padded with
 *  days from adjacent months so the calendar fills a rectangle. */
export function monthGrid(year, monthIndex) {
  const first = new Date(year, monthIndex, 1);
  const firstKey = toDateKey(first);
  const startWeek = weekKeys(firstKey);
  const weeks = [];
  let cursor = startWeek[0];
  // Keep adding weeks while we are still in this month (or the first
  // padded days before it).
  for (let w = 0; w < 6; w += 1) {
    const week = Array.from({ length: 7 }, (_, i) => addDays(cursor, i));
    weeks.push(week);
    cursor = addDays(cursor, 7);
    const lastDay = week[6];
    const lastDate = fromDateKey(lastDay);
    if (lastDate.getMonth() !== monthIndex && w >= 3) break;
  }
  return weeks;
}

/** True when key falls inside [startKey, endKey] inclusive. */
export function isInRange(key, startKey, endKey) {
  const a = startKey <= endKey ? startKey : endKey;
  const b = startKey <= endKey ? endKey : startKey;
  return key >= a && key <= b;
}

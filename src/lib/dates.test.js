/**
 * dates.test.js
 * Calendar key helpers used by week/month views.
 */

import { describe, expect, it } from "vitest";
import { addDays, fromDateKey, isInRange, toDateKey, weekKeys } from "@/lib/dates";

describe("date keys", () => {
  it("formats and parses local dates", () => {
    const key = toDateKey(new Date(2026, 11, 9));
    expect(key).toBe("2026-12-09");
    expect(fromDateKey(key).getDate()).toBe(9);
  });

  it("adds days across month boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("checks inclusive ranges", () => {
    expect(isInRange("2026-12-08", "2026-12-07", "2026-12-09")).toBe(true);
    expect(isInRange("2026-12-10", "2026-12-07", "2026-12-09")).toBe(false);
  });

  it("week starts on Monday", () => {
    expect(weekKeys("2026-12-13")[0]).toBe("2026-12-07"); // Sunday -> prior Monday
  });
});

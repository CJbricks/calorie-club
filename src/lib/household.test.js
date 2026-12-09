/**
 * household.test.js
 * Invite codes, share text, and local-upload offer heuristics.
 */

import { describe, expect, it } from "vitest";
import {
  buildInviteUrl,
  createInviteCode,
  formatInviteShareText,
  normalizeInviteCode,
  shouldOfferLocalUpload,
} from "@/lib/household";
import { isSupabaseConfigured } from "@/lib/supabase/env";

describe("invite helpers", () => {
  it("builds normalized kitchen codes", () => {
    const code = createInviteCode(() => 0);
    expect(code).toMatch(/^KITCHEN-[A-Z0-9]{4}$/);
    expect(normalizeInviteCode(" kitchen-ab12 ")).toBe("KITCHEN-AB12");
  });

  it("builds invite URLs and share text", () => {
    const url = buildInviteUrl("kitchen-zz99", "https://calorieclub.app");
    expect(url).toBe("https://calorieclub.app/invite/KITCHEN-ZZ99");
    const text = formatInviteShareText({
      householdName: "Bricks kitchen",
      inviteUrl: url,
      inviteCode: "KITCHEN-ZZ99",
    });
    expect(text).toContain("Bricks kitchen");
    expect(text).toContain(url);
    expect(text).toContain("KITCHEN-ZZ99");
  });

  it("defaults invite URLs to the canonical site origin", () => {
    const url = buildInviteUrl("kitchen-aa11");
    expect(url).toMatch(/\/invite\/KITCHEN-AA11$/);
    expect(url.startsWith("http")).toBe(true);
  });
});

describe("local upload offer", () => {
  it("skips empty or samples-only kitchens", () => {
    expect(shouldOfferLocalUpload(null)).toBe(false);
    expect(
      shouldOfferLocalUpload({
        recipes: [{ id: "s1", isSample: true }],
        mealEntries: [{ id: "sample-meal-1" }],
        eatenLog: [],
        shopping: { manualItems: [] },
        meta: {},
      }),
    ).toBe(false);
  });

  it("offers upload when real local data exists once", () => {
    expect(
      shouldOfferLocalUpload({
        recipes: [{ id: "r1", isSample: false, title: "Soup" }],
        mealEntries: [],
        eatenLog: [],
        shopping: { manualItems: [] },
        meta: {},
      }),
    ).toBe(true);

    expect(
      shouldOfferLocalUpload({
        recipes: [{ id: "r1", isSample: false }],
        mealEntries: [],
        eatenLog: [],
        shopping: { manualItems: [] },
        meta: { cloudUploadedAt: "2026-12-09T00:00:00.000Z" },
      }),
    ).toBe(false);
  });
});

describe("supabase fallback mode", () => {
  it("reports unconfigured when public env vars are missing", () => {
    expect(isSupabaseConfigured()).toBe(false);
  });
});

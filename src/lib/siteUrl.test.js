/**
 * siteUrl.test.js
 * Canonical origin helpers.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { LEGACY_VERCEL_HOST, SITE_URL, resolveSiteUrl } from "@/lib/siteUrl";

describe("siteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exports the production and legacy hosts", () => {
    expect(SITE_URL).toBe("https://calorieclub.app");
    expect(LEGACY_VERCEL_HOST).toBe("calorie-club-plum.vercel.app");
  });

  it("prefers NEXT_PUBLIC_SITE_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/");
    expect(resolveSiteUrl()).toBe("https://example.com");
  });

  it("uses the Vercel preview host when on a preview deploy", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "calorie-club-git-feat-xxx.vercel.app");
    expect(resolveSiteUrl()).toBe("https://calorie-club-git-feat-xxx.vercel.app");
  });

  it("falls back to localhost in development", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveSiteUrl()).toBe("http://localhost:3000");
  });

  it("falls back to the canonical production URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveSiteUrl()).toBe(SITE_URL);
  });
});

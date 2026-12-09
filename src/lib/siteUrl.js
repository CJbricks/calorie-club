/**
 * siteUrl.js
 * Canonical production origin for metadata, invite links, and outbound
 * user-agent strings. Override with NEXT_PUBLIC_SITE_URL when needed.
 */

/** Production domain (www redirects here at Vercel). */
export const SITE_URL = "https://calorieclub.app";

/** Legacy Vercel production host — permanently redirected to SITE_URL. */
export const LEGACY_VERCEL_HOST = "calorie-club-plum.vercel.app";

/**
 * Resolve the site origin for the current environment.
 * Prefers NEXT_PUBLIC_SITE_URL, then Vercel preview URL, then localhost
 * in development, otherwise the canonical production URL.
 */
export function resolveSiteUrl() {
  const fromEnv = String(process.env.NEXT_PUBLIC_SITE_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (fromEnv) return fromEnv;

  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
    const host = String(process.env.VERCEL_URL).replace(/^https?:\/\//, "").replace(/\/$/, "");
    if (host) return `https://${host}`;
  }

  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000";
  }

  return SITE_URL;
}

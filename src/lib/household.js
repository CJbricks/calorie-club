/**
 * household.js
 * Pure helpers for invite codes and share text. No Supabase calls here so
 * unit tests stay fast and RLS-independent.
 */

import { isSampleRecipe } from "@/lib/seed";
import { resolveSiteUrl } from "@/lib/siteUrl";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Build a short human-friendly invite code like KITCHEN-AB12. */
export function createInviteCode(random = Math.random) {
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return `KITCHEN-${suffix}`;
}

/** Normalize invite codes for comparison / URLs. */
export function normalizeInviteCode(code) {
  return String(code || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

/** Absolute invite URL for a code. Defaults to the canonical site origin. */
export function buildInviteUrl(code, origin) {
  const normalized = normalizeInviteCode(code);
  const base = String(origin || resolveSiteUrl() || "").replace(/\/$/, "");
  return `${base}/invite/${encodeURIComponent(normalized)}`;
}

/** Plain text for Web Share / SMS invite. */
export function formatInviteShareText({ householdName, inviteUrl, inviteCode }) {
  const name = householdName || "our kitchen";
  return [
    `Join ${name} on Calorie Club`,
    "",
    inviteUrl,
    "",
    `Or open the app and enter code: ${normalizeInviteCode(inviteCode)}`,
  ].join("\n");
}

/**
 * Decide whether local IndexedDB data is worth offering to upload.
 * Samples-only / empty kitchens should not nag.
 */
export function shouldOfferLocalUpload(localRoot) {
  if (!localRoot || typeof localRoot !== "object") return false;
  if (localRoot.meta?.cloudUploadedAt) return false;
  const recipes = localRoot.recipes || [];
  const realRecipes = recipes.filter((r) => !isSampleRecipe(r));
  const mealEntries = localRoot.mealEntries || [];
  const eatenLog = localRoot.eatenLog || [];
  const manuals = localRoot.shopping?.manualItems || [];
  return (
    realRecipes.length > 0 ||
    mealEntries.some((e) => !String(e.id || "").startsWith("sample-")) ||
    eatenLog.length > 0 ||
    manuals.length > 0
  );
}

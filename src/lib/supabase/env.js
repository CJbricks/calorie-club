/**
 * env.js
 * Public Supabase config helpers. When URL/key are missing the app stays
 * in local-only IndexedDB mode so production never breaks before the
 * database is connected.
 *
 * Marketplace installs may expose either NEXT_PUBLIC_SUPABASE_ANON_KEY or
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (and sometimes SUPABASE_URL without
 * the NEXT_PUBLIC_ prefix for server code). Prefer the public browser keys.
 */

function firstNonEmpty(...values) {
  for (const value of values) {
    const trimmed = String(value || "").trim();
    if (trimmed) return trimmed;
  }
  return "";
}

/** Read public Supabase env (inlined for the browser by Next). */
export function getSupabasePublicConfig() {
  const url = firstNonEmpty(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL,
  );
  const anonKey = firstNonEmpty(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
  );
  return {
    url,
    anonKey,
    configured: Boolean(url && anonKey),
  };
}

/** True when family sharing can talk to Supabase. */
export function isSupabaseConfigured() {
  return getSupabasePublicConfig().configured;
}

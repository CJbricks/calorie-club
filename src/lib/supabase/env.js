/**
 * env.js
 * Public Supabase config helpers. When URL/anon key are missing the app
 * stays in local-only IndexedDB mode so production never breaks before
 * the database is connected.
 */

/** Read public Supabase env (inlined for the browser by Next). */
export function getSupabasePublicConfig() {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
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

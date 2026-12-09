/**
 * client.js
 * Browser Supabase client. Returns null when env vars are unset so the
 * rest of the app can keep working offline / local-only.
 */

"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/lib/supabase/env";

let browserClient = null;

/** Lazy singleton browser client, or null in local-only mode. */
export function getSupabaseBrowserClient() {
  const { url, anonKey, configured } = getSupabasePublicConfig();
  if (!configured) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(url, anonKey);
  }
  return browserClient;
}

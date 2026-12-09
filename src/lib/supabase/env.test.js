/**
 * env.test.js
 * Public config falls back across Marketplace env name variants.
 */

import { afterEach, describe, expect, it } from "vitest";
import { getSupabasePublicConfig, isSupabaseConfigured } from "@/lib/supabase/env";

const KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
];

const saved = {};

function clearEnv() {
  for (const key of KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
}

function restoreEnv() {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

afterEach(() => {
  restoreEnv();
});

describe("getSupabasePublicConfig", () => {
  it("is unconfigured when URL/key missing", () => {
    clearEnv();
    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabasePublicConfig()).toEqual({
      url: "",
      anonKey: "",
      configured: false,
    });
  });

  it("prefers NEXT_PUBLIC_SUPABASE_ANON_KEY over publishable", () => {
    clearEnv();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
    expect(getSupabasePublicConfig()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
      configured: true,
    });
  });

  it("falls back to NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", () => {
    clearEnv();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
    expect(getSupabasePublicConfig().anonKey).toBe("publishable-key");
    expect(isSupabaseConfigured()).toBe(true);
  });

  it("falls back to SUPABASE_URL and SUPABASE_ANON_KEY", () => {
    clearEnv();
    process.env.SUPABASE_URL = "https://server.supabase.co";
    process.env.SUPABASE_ANON_KEY = "server-anon";
    expect(getSupabasePublicConfig()).toEqual({
      url: "https://server.supabase.co",
      anonKey: "server-anon",
      configured: true,
    });
  });
});

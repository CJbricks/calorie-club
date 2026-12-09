/**
 * auth/callback/route.js
 * Completes the email magic-link PKCE exchange, then sends the user home
 * (or to a safe relative `next` path).
 */

import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") || "/";
  const next = nextParam.startsWith("/") ? nextParam : "/";

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/settings?auth=local-only`);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${origin}/auth?error=${encodeURIComponent(error.message || "Sign-in failed")}`,
      );
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}

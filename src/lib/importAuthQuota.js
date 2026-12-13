/**
 * importAuthQuota.js
 * Shared signed-in household gate + photo_import_usage daily quota RPCs.
 * Used by from-photo and from-voice so both share the same 25/day counter.
 */

import { PHOTO_IMPORT_DAILY_LIMIT } from "@/lib/photoImport";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * @param {{
 *   signInError: string,
 *   householdError: string,
 *   canPaste?: boolean,
 * }} messages
 */
export async function requireHouseholdUser(messages) {
  const canPaste = messages.canPaste !== false;
  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return {
      error: Response.json(
        { error: messages.signInError, canPaste },
        { status: 401 },
      ),
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      error: Response.json(
        { error: messages.signInError, canPaste },
        { status: 401 },
      ),
    };
  }

  const { data: membership, error: memberError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError || !membership?.household_id) {
    return {
      error: Response.json(
        { error: messages.householdError, canPaste },
        { status: 403 },
      ),
    };
  }

  return { supabase, user, householdId: membership.household_id };
}

export function quotaRpcMissing(error) {
  return /check_photo_import_quota|try_consume_photo_import|function .* does not exist/i.test(
    error?.message || "",
  );
}

/**
 * @param {{
 *   setupError: string,
 *   checkFailedError: string,
 *   deniedError: (used: number, limit: number) => string,
 *   canPaste?: boolean,
 * }} messages
 */
export async function checkDailyQuota(supabase, messages) {
  const canPaste = messages.canPaste !== false;
  const { data, error } = await supabase.rpc("check_photo_import_quota", {
    p_daily_limit: PHOTO_IMPORT_DAILY_LIMIT,
  });

  if (error) {
    if (quotaRpcMissing(error)) {
      return {
        error: Response.json(
          { error: messages.setupError, canPaste },
          { status: 503 },
        ),
      };
    }
    return {
      error: Response.json(
        { error: messages.checkFailedError, canPaste },
        { status: 500 },
      ),
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.allowed) {
    const used = row?.used ?? PHOTO_IMPORT_DAILY_LIMIT;
    const limit = row?.daily_limit ?? PHOTO_IMPORT_DAILY_LIMIT;
    return {
      error: Response.json(
        {
          error: messages.deniedError(used, limit),
          canPaste,
          used,
          dailyLimit: limit,
        },
        { status: 429 },
      ),
    };
  }

  return { used: row.used, dailyLimit: row.daily_limit ?? PHOTO_IMPORT_DAILY_LIMIT };
}

/** Increment after a successful model read. */
export async function consumeDailyQuota(supabase) {
  const { data, error } = await supabase.rpc("try_consume_photo_import", {
    p_daily_limit: PHOTO_IMPORT_DAILY_LIMIT,
  });

  if (error) {
    return { error };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.allowed) {
    return { denied: true, used: row?.used, dailyLimit: row?.daily_limit };
  }

  return { used: row.used, dailyLimit: row.daily_limit ?? PHOTO_IMPORT_DAILY_LIMIT };
}

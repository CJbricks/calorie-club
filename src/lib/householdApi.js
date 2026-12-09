/**
 * householdApi.js
 * Create / join households and manage invites through Supabase.
 */

import { createInviteCode, normalizeInviteCode } from "@/lib/household";

/** In-flight ensureHousehold promises keyed by user id (tab-local dedupe). */
const ensureInflight = new Map();

async function requireUser(supabase) {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data?.user) throw new Error("Sign in first.");
  return data.user;
}

function mapHouseholdRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    createdAt: row.created_at,
  };
}

/**
 * Create a household for the current user (first sign-in).
 * Uses the create_household RPC so household + owner membership are atomic
 * and concurrent callers share one household.
 */
export async function createHousehold(supabase, { name = "Our kitchen" } = {}) {
  await requireUser(supabase);

  const result = await supabase.rpc("create_household", { p_name: name });
  if (result.error) throw result.error;

  const row = Array.isArray(result.data) ? result.data[0] : result.data;
  const household = mapHouseholdRow(row);
  if (!household) throw new Error("Could not create household.");
  return household;
}

/** Ensure the signed-in user has a household (create if missing). */
export async function ensureHousehold(supabase) {
  const user = await requireUser(supabase);
  const key = user.id;
  const existing = ensureInflight.get(key);
  if (existing) return existing;

  const pending = (async () => {
    const { fetchMyHousehold } = await import("@/lib/cloudSync");
    const current = await fetchMyHousehold(supabase);
    if (current?.household) return current;
    await createHousehold(supabase);
    return fetchMyHousehold(supabase).then((next) => {
      if (next?.household) return next;
      throw new Error("Could not load household after create.");
    });
  })().finally(() => {
    if (ensureInflight.get(key) === pending) ensureInflight.delete(key);
  });

  ensureInflight.set(key, pending);
  return pending;
}

/** Look up a household by invite code (RPC). */
export async function findHouseholdByInvite(supabase, code) {
  const normalized = normalizeInviteCode(code);
  const result = await supabase.rpc("find_household_by_invite", { code: normalized });
  if (result.error) throw result.error;
  const row = Array.isArray(result.data) ? result.data[0] : result.data;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
  };
}

/**
 * Join a household by invite code.
 * Leaves any previous household membership first (one home per user).
 */
export async function joinHouseholdByInvite(supabase, code) {
  const user = await requireUser(supabase);
  const household = await findHouseholdByInvite(supabase, code);
  if (!household) throw new Error("That invite code was not found.");

  // Leave previous household if any.
  await supabase.from("household_members").delete().eq("user_id", user.id);

  const member = await supabase.from("household_members").insert({
    household_id: household.id,
    user_id: user.id,
    email: user.email || "",
    display_name: user.email?.split("@")[0] || "Family",
    role: "member",
  });
  if (member.error) throw member.error;

  return household;
}

/** Rotate invite code (owner). */
export async function rotateInviteCode(supabase, householdId) {
  const inviteCode = createInviteCode();
  const result = await supabase
    .from("households")
    .update({ invite_code: inviteCode })
    .eq("id", householdId)
    .select("id, name, invite_code, created_at")
    .single();
  if (result.error) throw result.error;
  return mapHouseholdRow(result.data);
}

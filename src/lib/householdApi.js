/**
 * householdApi.js
 * Create / join households and manage invites through Supabase.
 */

import { createInviteCode, normalizeInviteCode } from "@/lib/household";

async function requireUser(supabase) {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data?.user) throw new Error("Sign in first.");
  return data.user;
}

/** Create a household for the current user (first sign-in). */
export async function createHousehold(supabase, { name = "Our kitchen" } = {}) {
  const user = await requireUser(supabase);
  const inviteCode = createInviteCode();

  const created = await supabase
    .from("households")
    .insert({
      name,
      invite_code: inviteCode,
      created_by: user.id,
    })
    .select("id, name, invite_code, created_at")
    .single();

  if (created.error) throw created.error;

  const member = await supabase.from("household_members").insert({
    household_id: created.data.id,
    user_id: user.id,
    email: user.email || "",
    display_name: user.email?.split("@")[0] || "Family",
    role: "owner",
  });

  if (member.error) throw member.error;

  return {
    id: created.data.id,
    name: created.data.name,
    inviteCode: created.data.invite_code,
    createdAt: created.data.created_at,
  };
}

/** Ensure the signed-in user has a household (create if missing). */
export async function ensureHousehold(supabase) {
  const { fetchMyHousehold } = await import("@/lib/cloudSync");
  const current = await fetchMyHousehold(supabase);
  if (current?.household) return current;
  const household = await createHousehold(supabase);
  return fetchMyHousehold(supabase).then((next) => next || { household });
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
  return {
    id: result.data.id,
    name: result.data.name,
    inviteCode: result.data.invite_code,
    createdAt: result.data.created_at,
  };
}

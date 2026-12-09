/**
 * cloudSync.js
 * Pull / push household app data through Supabase. IndexedDB remains the
 * offline cache via storage.js; this module only talks to the network.
 */

import {
  cloudRowsToAppRoot,
  eatenToRow,
  mealEntryToRow,
  recipeToRow,
  shoppingToRow,
} from "@/lib/cloudMap";

async function assertOk(label, result) {
  if (result?.error) {
    throw new Error(`${label}: ${result.error.message || "request failed"}`);
  }
  return result?.data;
}

/** Load membership + household for the signed-in user. */
export async function fetchMyHousehold(supabase) {
  if (!supabase) return null;
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  const user = userData?.user;
  if (!user) return null;

  const membership = await supabase
    .from("household_members")
    .select("household_id, role, email, display_name, joined_at, households(id, name, invite_code, created_at)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership.error && membership.error.code !== "PGRST116") {
    throw membership.error;
  }
  if (!membership.data) {
    return { user, membership: null, household: null, members: [] };
  }

  const household = membership.data.households
    ? {
        id: membership.data.households.id,
        name: membership.data.households.name,
        inviteCode: membership.data.households.invite_code,
        createdAt: membership.data.households.created_at,
      }
    : null;

  const membersResult = await supabase
    .from("household_members")
    .select("user_id, email, display_name, role, joined_at")
    .eq("household_id", membership.data.household_id);

  await assertOk("load members", membersResult);

  return {
    user,
    membership: {
      householdId: membership.data.household_id,
      role: membership.data.role,
      email: membership.data.email,
      displayName: membership.data.display_name,
      joinedAt: membership.data.joined_at,
    },
    household,
    members: (membersResult.data || []).map((m) => ({
      userId: m.user_id,
      email: m.email || "",
      displayName: m.display_name || "",
      role: m.role,
      joinedAt: m.joined_at,
    })),
  };
}

/** Pull the full household document into app root shape. */
export async function pullHouseholdData(supabase, householdId) {
  if (!supabase || !householdId) {
    return cloudRowsToAppRoot();
  }

  const [recipes, mealEntries, eatenLog, shopping] = await Promise.all([
    supabase.from("recipes").select("*").eq("household_id", householdId),
    supabase.from("meal_entries").select("*").eq("household_id", householdId),
    supabase.from("eaten_log").select("*").eq("household_id", householdId),
    supabase.from("shopping_state").select("*").eq("household_id", householdId).maybeSingle(),
  ]);

  await assertOk("pull recipes", recipes);
  await assertOk("pull meal entries", mealEntries);
  await assertOk("pull eaten log", eatenLog);
  if (shopping.error && shopping.error.code !== "PGRST116") {
    throw shopping.error;
  }

  return cloudRowsToAppRoot({
    recipes: recipes.data || [],
    mealEntries: mealEntries.data || [],
    eatenLog: eatenLog.data || [],
    shopping: shopping.data || null,
  });
}

/**
 * Replace household cloud data with the local app document.
 * Used for first upload and ongoing sync (simple full snapshot).
 */
export async function pushHouseholdData(supabase, householdId, root) {
  if (!supabase || !householdId || !root) return;

  const recipeRows = (root.recipes || []).map((r) => recipeToRow(r, householdId));
  const mealRows = (root.mealEntries || []).map((e) => mealEntryToRow(e, householdId));
  const eatenRows = (root.eatenLog || []).map((e) => eatenToRow(e, householdId));
  const shoppingRow = shoppingToRow(root.shopping, householdId);

  // Delete rows that disappeared locally (keep household scoped).
  const recipeIds = recipeRows.map((r) => r.id);
  const mealIds = mealRows.map((r) => r.id);
  const eatenIds = eatenRows.map((r) => r.id);

  const existingRecipes = await supabase
    .from("recipes")
    .select("id")
    .eq("household_id", householdId);
  await assertOk("list recipes", existingRecipes);
  const toDeleteRecipes = (existingRecipes.data || [])
    .map((r) => r.id)
    .filter((id) => !recipeIds.includes(id));
  if (toDeleteRecipes.length) {
    await assertOk(
      "delete recipes",
      await supabase.from("recipes").delete().in("id", toDeleteRecipes),
    );
  }

  const existingMeals = await supabase
    .from("meal_entries")
    .select("id")
    .eq("household_id", householdId);
  await assertOk("list meals", existingMeals);
  const toDeleteMeals = (existingMeals.data || [])
    .map((r) => r.id)
    .filter((id) => !mealIds.includes(id));
  if (toDeleteMeals.length) {
    await assertOk(
      "delete meals",
      await supabase.from("meal_entries").delete().in("id", toDeleteMeals),
    );
  }

  const existingEaten = await supabase
    .from("eaten_log")
    .select("id")
    .eq("household_id", householdId);
  await assertOk("list eaten", existingEaten);
  const toDeleteEaten = (existingEaten.data || [])
    .map((r) => r.id)
    .filter((id) => !eatenIds.includes(id));
  if (toDeleteEaten.length) {
    await assertOk(
      "delete eaten",
      await supabase.from("eaten_log").delete().in("id", toDeleteEaten),
    );
  }

  if (recipeRows.length) {
    await assertOk(
      "upsert recipes",
      await supabase.from("recipes").upsert(recipeRows, { onConflict: "id" }),
    );
  }
  if (mealRows.length) {
    await assertOk(
      "upsert meals",
      await supabase.from("meal_entries").upsert(mealRows, { onConflict: "id" }),
    );
  }
  if (eatenRows.length) {
    await assertOk(
      "upsert eaten",
      await supabase.from("eaten_log").upsert(eatenRows, { onConflict: "id" }),
    );
  }

  await assertOk(
    "upsert shopping",
    await supabase.from("shopping_state").upsert(shoppingRow, { onConflict: "household_id" }),
  );
}

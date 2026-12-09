/**
 * api/recipes/from-photo/route.js
 * Signed-in household photo → recipe draft via Vercel AI Gateway vision.
 * Photos are never stored; only a per-household daily usage counter is kept.
 */

import { generateText, Output } from "ai";
import {
  mapPhotoRecipeToApp,
  PHOTO_IMPORT_DAILY_LIMIT,
  PHOTO_IMPORT_MAX_IMAGES,
  PHOTO_IMPORT_SYSTEM_PROMPT,
  photoRecipeSchema,
  resolvePhotoImportModel,
} from "@/lib/photoImport";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const PASTE_HINT = " Or use Paste text instead.";

function friendlyModelError(err) {
  const message = String(err?.message || err || "");
  if (/No recipe found/i.test(message)) return message;
  if (/AI Gateway|API key|OIDC|Unauthorized|401|403|permission_denied/i.test(message)) {
    return `Photo import isn’t available right now.${PASTE_HINT}`;
  }
  if (/timeout|ETIMEDOUT|aborted/i.test(message)) {
    return `That took too long to read.${PASTE_HINT}`;
  }
  return `Couldn’t read a recipe from those photos.${PASTE_HINT}`;
}

/** Log gateway/model failures without dumping image bytes or secrets. */
function logPhotoImportFailure(err) {
  const status =
    err?.statusCode ?? err?.status ?? err?.response?.status ?? err?.cause?.statusCode;
  const type =
    err?.type ??
    err?.data?.type ??
    err?.data?.error?.type ??
    err?.cause?.type ??
    err?.name;
  const message = String(err?.message || err || "Unknown error").slice(0, 500);
  console.error("[from-photo] model/gateway error", { status, message, type });
}

function decodeImagePayload(item, index) {
  if (!item || typeof item !== "object") {
    throw new Error(`Photo ${index + 1} is missing.`);
  }
  let mediaType = String(item.mediaType || item.mimeType || "").trim().toLowerCase();
  let base64 = String(item.base64 || "").trim();

  if (!base64 && item.dataUrl) {
    const match = String(item.dataUrl).match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) throw new Error(`Photo ${index + 1} isn’t a valid image.`);
    mediaType = match[1].toLowerCase();
    base64 = match[2];
  }

  if (!base64) throw new Error(`Photo ${index + 1} is empty.`);
  if (!mediaType.startsWith("image/")) {
    throw new Error(`Photo ${index + 1} must be an image.`);
  }

  // Rough decoded size check (~3.2MB each keeps a 4-photo batch under 4.5MB JSON).
  const bytesApprox = Math.ceil((base64.length * 3) / 4);
  if (bytesApprox > 3_200_000) {
    throw new Error(
      `Photo ${index + 1} is still too large after resize. Try fewer photos or Paste text.`,
    );
  }

  return {
    mediaType,
    data: Buffer.from(base64, "base64"),
  };
}

async function requireHouseholdUser() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return {
      error: Response.json(
        { error: `Sign in on Account to import from photos.${PASTE_HINT}`, canPaste: true },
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
        { error: `Sign in on Account to import from photos.${PASTE_HINT}`, canPaste: true },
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
        {
          error: `Join or create a household on Account before importing photos.${PASTE_HINT}`,
          canPaste: true,
        },
        { status: 403 },
      ),
    };
  }

  return { supabase, user, householdId: membership.household_id };
}

function quotaRpcMissing(error) {
  return /check_photo_import_quota|try_consume_photo_import|function .* does not exist/i.test(
    error?.message || "",
  );
}

function quotaSetupErrorResponse() {
  return Response.json(
    {
      error:
        "Photo import isn’t set up on the database yet. Ask CJ to run the latest Supabase SQL, or use Paste text.",
      canPaste: true,
    },
    { status: 503 },
  );
}

function quotaDeniedResponse(row) {
  const used = row?.used ?? PHOTO_IMPORT_DAILY_LIMIT;
  const limit = row?.daily_limit ?? PHOTO_IMPORT_DAILY_LIMIT;
  return Response.json(
    {
      error: `This household has used all ${limit} photo imports for today (${used}/${limit}). Try again tomorrow, or use Paste text.`,
      canPaste: true,
      used,
      dailyLimit: limit,
    },
    { status: 429 },
  );
}

/** Read-only check: does not increment today's count. */
async function checkDailyQuota(supabase) {
  const { data, error } = await supabase.rpc("check_photo_import_quota", {
    p_daily_limit: PHOTO_IMPORT_DAILY_LIMIT,
  });

  if (error) {
    if (quotaRpcMissing(error)) {
      return { error: quotaSetupErrorResponse() };
    }
    return {
      error: Response.json(
        { error: `Couldn’t check today’s photo import limit.${PASTE_HINT}`, canPaste: true },
        { status: 500 },
      ),
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.allowed) {
    return { error: quotaDeniedResponse(row) };
  }

  return { used: row.used, dailyLimit: row.daily_limit ?? PHOTO_IMPORT_DAILY_LIMIT };
}

/** Increment after a successful model read. */
async function consumeDailyQuota(supabase) {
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

export async function POST(request) {
  const auth = await requireHouseholdUser();
  if (auth.error) return auth.error;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: `Those photos couldn’t be read.${PASTE_HINT}`, canPaste: true },
      { status: 400 },
    );
  }

  const imagesIn = Array.isArray(body?.images) ? body.images : [];
  if (imagesIn.length === 0) {
    return Response.json(
      { error: `Add at least one photo first.${PASTE_HINT}`, canPaste: true },
      { status: 400 },
    );
  }
  if (imagesIn.length > PHOTO_IMPORT_MAX_IMAGES) {
    return Response.json(
      {
        error: `You can send up to ${PHOTO_IMPORT_MAX_IMAGES} photos at a time.${PASTE_HINT}`,
        canPaste: true,
      },
      { status: 400 },
    );
  }

  let files;
  try {
    files = imagesIn.map((item, index) => decodeImagePayload(item, index));
  } catch (err) {
    return Response.json(
      { error: `${err?.message || "Invalid photo."}${PASTE_HINT}`, canPaste: true },
      { status: 400 },
    );
  }

  // Check the cap before calling the model so failures don't burn a slot.
  const quota = await checkDailyQuota(auth.supabase);
  if (quota.error) return quota.error;

  const model = resolvePhotoImportModel();
  const content = [
    {
      type: "text",
      text: "Extract the recipe from these photo(s). Merge multiple pages into one recipe.",
    },
    ...files.map((file) => ({
      type: "file",
      data: file.data,
      mediaType: file.mediaType,
    })),
  ];

  let draft;
  try {
    const result = await generateText({
      model,
      system: PHOTO_IMPORT_SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
      output: Output.object({ schema: photoRecipeSchema }),
      providerOptions: {
        gateway: {
          // Hobby-safe: disallow training (free). Do not set zeroDataRetention —
          // that requires a paid plan or purchased AI Gateway credits and 403s on Hobby.
          disallowPromptTraining: true,
        },
      },
    });

    draft = mapPhotoRecipeToApp(result.output);
  } catch (err) {
    logPhotoImportFailure(err);
    const message = friendlyModelError(err);
    const status = /No recipe found/i.test(message) ? 422 : 502;
    return Response.json({ error: message, canPaste: true }, { status });
  }

  const consumed = await consumeDailyQuota(auth.supabase);
  if (consumed.error) {
    // Model already succeeded — still return the draft; log quota trouble.
    console.error("[from-photo] consume quota failed after successful read", {
      message: String(consumed.error.message || consumed.error).slice(0, 500),
    });
    return Response.json({
      recipe: draft,
      usage: {
        used: (quota.used ?? 0) + 1,
        dailyLimit: quota.dailyLimit,
        model,
      },
    });
  }

  if (consumed.denied) {
    // Rare race: another import hit the cap between check and consume.
    // Return the draft anyway since the model call already succeeded.
    console.error("[from-photo] quota denied after successful read (race)", {
      used: consumed.used,
      dailyLimit: consumed.dailyLimit,
    });
    return Response.json({
      recipe: draft,
      usage: {
        used: consumed.used ?? PHOTO_IMPORT_DAILY_LIMIT,
        dailyLimit: consumed.dailyLimit ?? PHOTO_IMPORT_DAILY_LIMIT,
        model,
      },
    });
  }

  return Response.json({
    recipe: draft,
    usage: {
      used: consumed.used,
      dailyLimit: consumed.dailyLimit,
      model,
    },
  });
}

/**
 * api/recipes/from-voice/route.js
 * Signed-in household audio → recipe draft (or single step text) via
 * Vercel AI Gateway. Audio is never stored; shares photo_import_usage quota.
 */

import { generateText, Output } from "ai";
import {
  checkDailyQuota,
  consumeDailyQuota,
  requireHouseholdUser,
} from "@/lib/importAuthQuota";
import { PHOTO_IMPORT_DAILY_LIMIT } from "@/lib/photoImport";
import {
  decodeAudioPayload,
  mapVoiceRecipeToApp,
  mapVoiceStepToText,
  resolveVoiceImportModel,
  VOICE_IMPORT_MAX_BYTES,
  VOICE_IMPORT_SYSTEM_PROMPT,
  VOICE_STEP_MAX_BYTES,
  VOICE_STEP_SYSTEM_PROMPT,
  voiceRecipeSchema,
  voiceStepSchema,
} from "@/lib/voiceImport";

export const runtime = "nodejs";
export const maxDuration = 60;

const PASTE_HINT = " Or use Paste text instead.";

function friendlyModelError(err, mode) {
  const message = String(err?.message || err || "");
  if (/No recipe found/i.test(message)) return message;
  if (/AI Gateway|API key|OIDC|Unauthorized|401|403|permission_denied/i.test(message)) {
    return mode === "step"
      ? "Voice dictation isn’t available right now. Try typing, or use your keyboard mic."
      : `Voice import isn’t available right now.${PASTE_HINT}`;
  }
  if (/timeout|ETIMEDOUT|aborted/i.test(message)) {
    return mode === "step"
      ? "That took too long to transcribe. Try a shorter clip, or type the step."
      : `That took too long to hear.${PASTE_HINT}`;
  }
  return mode === "step"
    ? "Couldn’t transcribe that step. Try again, or type it."
    : `Couldn’t hear a recipe in that recording.${PASTE_HINT}`;
}

/** Log gateway/model failures without dumping audio bytes or secrets. */
function logVoiceImportFailure(err) {
  const status =
    err?.statusCode ?? err?.status ?? err?.response?.status ?? err?.cause?.statusCode;
  const type =
    err?.type ??
    err?.data?.type ??
    err?.data?.error?.type ??
    err?.cause?.type ??
    err?.name;
  const message = String(err?.message || err || "Unknown error").slice(0, 500);
  console.error("[from-voice] model/gateway error", { status, message, type });
}

async function finishWithQuota(supabase, quota, model, payload) {
  const consumed = await consumeDailyQuota(supabase);
  if (consumed.error) {
    console.error("[from-voice] consume quota failed after successful read", {
      message: String(consumed.error.message || consumed.error).slice(0, 500),
    });
    return Response.json({
      ...payload,
      usage: {
        used: (quota.used ?? 0) + 1,
        dailyLimit: quota.dailyLimit,
        model,
      },
    });
  }

  if (consumed.denied) {
    console.error("[from-voice] quota denied after successful read (race)", {
      used: consumed.used,
      dailyLimit: consumed.dailyLimit,
    });
    return Response.json({
      ...payload,
      usage: {
        used: consumed.used ?? PHOTO_IMPORT_DAILY_LIMIT,
        dailyLimit: consumed.dailyLimit ?? PHOTO_IMPORT_DAILY_LIMIT,
        model,
      },
    });
  }

  return Response.json({
    ...payload,
    usage: {
      used: consumed.used,
      dailyLimit: consumed.dailyLimit,
      model,
    },
  });
}

export async function POST(request) {
  const auth = await requireHouseholdUser({
    signInError: `Sign in on Account to import from voice.${PASTE_HINT}`,
    householdError: `Join or create a household on Account before importing from voice.${PASTE_HINT}`,
    canPaste: true,
  });
  if (auth.error) return auth.error;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: `That recording couldn’t be read.${PASTE_HINT}`, canPaste: true },
      { status: 400 },
    );
  }

  const mode = body?.mode === "step" ? "step" : "recipe";
  const audioIn = body?.audio && typeof body.audio === "object" ? body.audio : null;
  if (!audioIn) {
    return Response.json(
      {
        error:
          mode === "step"
            ? "Record a step first."
            : `Record the recipe first.${PASTE_HINT}`,
        canPaste: mode === "recipe",
      },
      { status: 400 },
    );
  }

  let file;
  try {
    file = decodeAudioPayload(audioIn, {
      maxBytes: mode === "step" ? VOICE_STEP_MAX_BYTES : VOICE_IMPORT_MAX_BYTES,
      label: mode === "step" ? "Step recording" : "Recording",
    });
  } catch (err) {
    return Response.json(
      {
        error: `${err?.message || "Invalid audio."}${mode === "recipe" ? PASTE_HINT : ""}`,
        canPaste: mode === "recipe",
      },
      { status: 400 },
    );
  }

  const quota = await checkDailyQuota(auth.supabase, {
    setupError:
      mode === "step"
        ? "Voice dictation isn’t set up on the database yet. Ask CJ to run the latest Supabase SQL, or type the step."
        : "Voice import isn’t set up on the database yet. Ask CJ to run the latest Supabase SQL, or use Paste text.",
    checkFailedError:
      mode === "step"
        ? "Couldn’t check today’s voice import limit. Try typing the step."
        : `Couldn’t check today’s voice import limit.${PASTE_HINT}`,
    deniedError: (used, limit) =>
      mode === "step"
        ? `This household has used all ${limit} AI imports for today (${used}/${limit}). Try again tomorrow, or type the step.`
        : `This household has used all ${limit} AI imports for today (${used}/${limit}). Try again tomorrow, or use Paste text.`,
    canPaste: mode === "recipe",
  });
  if (quota.error) return quota.error;

  const model = resolveVoiceImportModel();

  try {
    if (mode === "step") {
      const result = await generateText({
        model,
        system: VOICE_STEP_SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Transcribe this cooking step from the audio.",
              },
              {
                type: "file",
                data: file.data,
                mediaType: file.mediaType,
              },
            ],
          },
        ],
        output: Output.object({ schema: voiceStepSchema }),
        providerOptions: {
          gateway: {
            // Hobby-safe: disallow training (free). Do not set zeroDataRetention.
            disallowPromptTraining: true,
          },
        },
      });

      const text = mapVoiceStepToText(result.output);
      if (!text) {
        return Response.json(
          { error: "Couldn’t catch any words. Try again, or type the step." },
          { status: 422 },
        );
      }

      return finishWithQuota(auth.supabase, quota, model, { text, mode: "step" });
    }

    const result = await generateText({
      model,
      system: VOICE_IMPORT_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extract the recipe from this spoken audio.",
            },
            {
              type: "file",
              data: file.data,
              mediaType: file.mediaType,
            },
          ],
        },
      ],
      output: Output.object({ schema: voiceRecipeSchema }),
      providerOptions: {
        gateway: {
          // Hobby-safe: disallow training (free). Do not set zeroDataRetention —
          // that requires a paid plan or purchased AI Gateway credits and 403s on Hobby.
          disallowPromptTraining: true,
        },
      },
    });

    const draft = mapVoiceRecipeToApp(result.output);
    return finishWithQuota(auth.supabase, quota, model, {
      recipe: draft,
      mode: "recipe",
    });
  } catch (err) {
    logVoiceImportFailure(err);
    const message = friendlyModelError(err, mode);
    const status = /No recipe found/i.test(message) ? 422 : 502;
    return Response.json(
      { error: message, canPaste: mode === "recipe" },
      { status },
    );
  }
}

/**
 * voiceImport.js
 * Spoken-recipe extraction: zod schema + mapping into the same draft shape
 * as photo / link / paste import. Also covers single-step transcription.
 */

import { z } from "zod";
import {
  blankOptionalText,
  DEFAULT_PHOTO_IMPORT_MODEL,
  mapPhotoRecipeToApp,
  photoRecipeSchema,
  resolvePhotoImportModel,
} from "@/lib/photoImport";

export const DEFAULT_VOICE_IMPORT_MODEL = DEFAULT_PHOTO_IMPORT_MODEL;
export const VOICE_IMPORT_MAX_DURATION_MS = 3 * 60 * 1000;
export const VOICE_IMPORT_MAX_BYTES = 3_200_000;
export const VOICE_STEP_MAX_DURATION_MS = 60 * 1000;
export const VOICE_STEP_MAX_BYTES = 1_200_000;

/** MIME types Gemini / the AI Gateway accept for spoken audio. */
export const VOICE_ALLOWED_MEDIA_TYPES = new Set([
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/webm",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/aac",
]);

/**
 * Resolve the voice model: VOICE_IMPORT_MODEL → PHOTO_IMPORT_MODEL → default.
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env]
 */
export function resolveVoiceImportModel(env = process.env) {
  const voice = String(env?.VOICE_IMPORT_MODEL || "").trim();
  if (voice) return voice;
  return resolvePhotoImportModel(env) || DEFAULT_VOICE_IMPORT_MODEL;
}

/** Full spoken recipe — same fields as photo, plus optional categories/tags. */
export const voiceRecipeSchema = photoRecipeSchema.extend({
  foundRecipe: z
    .boolean()
    .describe("True only when the audio clearly describes a cookable recipe."),
  categories: z
    .array(z.string())
    .default([])
    .describe(
      "Meal categories if the speaker named them (e.g. dinner, breakfast, desserts, quick). Empty when not mentioned.",
    ),
  tags: z
    .array(z.string())
    .default([])
    .describe("Free-form tags if the speaker named them. Empty when not mentioned."),
  ingredients: z
    .array(z.string())
    .default([])
    .describe(
      "Ingredient lines as spoken (quantity + unit + name + optional note). One ingredient per array entry.",
    ),
  steps: z
    .array(z.string())
    .default([])
    .describe(
      "Cooking steps in order, transcribed faithfully. Do not invent or append bracketed notes of your own.",
    ),
});

export const voiceStepSchema = z.object({
  text: z
    .string()
    .default("")
    .describe(
      "The spoken cooking step as clean prose. Empty string if nothing useful was said. Never write null/none/n/a/unknown. Do not invent bracketed notes.",
    ),
});

/**
 * Map voice structured output → app recipe draft (no id / timestamps).
 * Reuses photo mapping, then overlays spoken categories/tags when present.
 */
export function mapVoiceRecipeToApp(raw) {
  const parsed = voiceRecipeSchema.parse(raw || {});
  let draft;
  try {
    draft = mapPhotoRecipeToApp(parsed);
  } catch (err) {
    const message = String(err?.message || err || "");
    if (/No recipe found/i.test(message)) {
      throw new Error(
        "No recipe found in that recording. Try speaking the title, ingredients, and steps clearly, or use Paste text instead.",
      );
    }
    throw err;
  }

  const categories = (parsed.categories || [])
    .map((c) => blankOptionalText(c).toLowerCase())
    .filter(Boolean);
  const tags = (parsed.tags || [])
    .map((t) => blankOptionalText(t).replace(/^#/, ""))
    .filter(Boolean);

  if (categories.length) {
    draft.categories = [...new Set(categories)];
  }
  if (tags.length) {
    draft.tags = [...new Set(tags)];
  }

  return draft;
}

export function mapVoiceStepToText(raw) {
  const parsed = voiceStepSchema.parse(raw || {});
  return blankOptionalText(parsed.text);
}

/**
 * Normalize a client mediaType / data URL type for audio.
 * Strips codecs (e.g. audio/webm;codecs=opus → audio/webm).
 */
export function normalizeAudioMediaType(value) {
  const raw = String(value || "")
    .trim()
    .toLowerCase()
    .split(";")[0]
    .trim();
  if (raw === "audio/x-m4a" || raw === "audio/m4a") return "audio/mp4";
  if (raw === "audio/mp3") return "audio/mpeg";
  if (raw === "audio/wave" || raw === "audio/x-wav") return "audio/wav";
  return raw;
}

export function isAllowedAudioMediaType(value) {
  return VOICE_ALLOWED_MEDIA_TYPES.has(normalizeAudioMediaType(value));
}

/**
 * Decode a JSON audio payload ({ dataUrl } or { base64, mediaType }).
 * @param {object} item
 * @param {{ maxBytes?: number, label?: string }} [opts]
 */
export function decodeAudioPayload(item, opts = {}) {
  const maxBytes = opts.maxBytes ?? VOICE_IMPORT_MAX_BYTES;
  const label = opts.label || "Recording";

  if (!item || typeof item !== "object") {
    throw new Error(`${label} is missing.`);
  }

  let mediaType = normalizeAudioMediaType(item.mediaType || item.mimeType || "");
  let base64 = String(item.base64 || "").trim();

  if (!base64 && item.dataUrl) {
    const match = String(item.dataUrl).match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) throw new Error(`${label} isn’t valid audio.`);
    mediaType = normalizeAudioMediaType(match[1]);
    base64 = match[2];
  }

  if (!base64) throw new Error(`${label} is empty.`);
  if (!isAllowedAudioMediaType(mediaType)) {
    throw new Error(`${label} must be an audio file (for example M4A or WebM).`);
  }

  const bytesApprox = Math.ceil((base64.length * 3) / 4);
  if (bytesApprox > maxBytes) {
    throw new Error(
      `${label} is too large (max about ${Math.round(maxBytes / 100_000) / 10}MB). Try a shorter clip.`,
    );
  }

  return {
    mediaType: normalizeAudioMediaType(mediaType),
    data: Buffer.from(base64, "base64"),
    bytesApprox,
  };
}

export const VOICE_IMPORT_SYSTEM_PROMPT = `You extract cookable recipes from spoken audio (someone dictating a recipe aloud).

Rules:
- Set foundRecipe to true only when you can hear a real recipe (ingredients and/or steps).
- Transcribe faithfully from the speech — keep the speaker's wording where practical.
- Split ingredients into separate lines; include quantity, unit, and name when spoken.
- Numbered cooking steps should become an ordered steps array (without the numbers in the text unless the speaker said them as part of the instruction).
- Do not add bracketed notes, clarifications, or commentary of your own to steps (for example do not append "[until golden]" unless those words were spoken).
- Capture prep notes / tips if mentioned.
- If the speaker named meal categories (dinner, breakfast, desserts, quick) or tags, include them; otherwise leave those arrays empty.
- For any optional text field you cannot hear (notes, title, and similar), use an empty string. Never write the words null, none, n/a, or unknown.
- For optional numbers you cannot hear (servings, times, oven temperature), omit the field or use JSON null — never a string placeholder.
- Oven temperature: number plus F or C when stated.
- Times: convert to whole minutes.
- Never invent a full recipe when the audio is silent, unintelligible, or unrelated.`;

export const VOICE_STEP_SYSTEM_PROMPT = `You transcribe one cooking step from short spoken audio.

Rules:
- Return the step as clean, natural prose in the text field.
- Fix obvious speech-to-text issues but do not invent ingredients, times, or techniques that were not spoken.
- Do not add bracketed notes or commentary of your own.
- If the audio is silent, empty, or unrelated to cooking, return an empty string.
- Never write the words null, none, n/a, or unknown.`;

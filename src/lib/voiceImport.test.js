/**
 * voiceImport.test.js
 * Model resolution, MIME helpers, audio decode, mapping, step text.
 */

import { describe, expect, it } from "vitest";
import { DEFAULT_PHOTO_IMPORT_MODEL } from "@/lib/photoImport";
import {
  decodeAudioPayload,
  DEFAULT_VOICE_IMPORT_MODEL,
  isAllowedAudioMediaType,
  mapVoiceRecipeToApp,
  mapVoiceStepToText,
  normalizeAudioMediaType,
  resolveVoiceImportModel,
  VOICE_IMPORT_MAX_BYTES,
  voiceRecipeSchema,
} from "@/lib/voiceImport";

describe("resolveVoiceImportModel", () => {
  it("prefers VOICE_IMPORT_MODEL", () => {
    expect(
      resolveVoiceImportModel({
        VOICE_IMPORT_MODEL: "google/gemini-2.5-flash-lite",
        PHOTO_IMPORT_MODEL: "google/gemini-2.0-flash",
      }),
    ).toBe("google/gemini-2.5-flash-lite");
  });

  it("falls back to PHOTO_IMPORT_MODEL", () => {
    expect(
      resolveVoiceImportModel({
        PHOTO_IMPORT_MODEL: "google/gemini-2.0-flash",
      }),
    ).toBe("google/gemini-2.0-flash");
  });

  it("defaults to gemini 2.5 flash", () => {
    expect(resolveVoiceImportModel({})).toBe(DEFAULT_VOICE_IMPORT_MODEL);
    expect(DEFAULT_VOICE_IMPORT_MODEL).toBe(DEFAULT_PHOTO_IMPORT_MODEL);
  });
});

describe("normalizeAudioMediaType / isAllowedAudioMediaType", () => {
  it("strips codecs and aliases m4a/mp3", () => {
    expect(normalizeAudioMediaType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(normalizeAudioMediaType("audio/m4a")).toBe("audio/mp4");
    expect(normalizeAudioMediaType("audio/mp3")).toBe("audio/mpeg");
    expect(normalizeAudioMediaType("audio/x-wav")).toBe("audio/wav");
  });

  it("accepts common spoken-audio types", () => {
    expect(isAllowedAudioMediaType("audio/mp4")).toBe(true);
    expect(isAllowedAudioMediaType("audio/webm;codecs=opus")).toBe(true);
    expect(isAllowedAudioMediaType("image/jpeg")).toBe(false);
  });
});

describe("decodeAudioPayload", () => {
  it("decodes a data URL", () => {
    const bytes = Buffer.from("fake-audio");
    const dataUrl = `data:audio/webm;base64,${bytes.toString("base64")}`;
    const decoded = decodeAudioPayload({ dataUrl });
    expect(decoded.mediaType).toBe("audio/webm");
    expect(Buffer.compare(decoded.data, bytes)).toBe(0);
  });

  it("rejects non-audio and oversized payloads", () => {
    expect(() => decodeAudioPayload({ dataUrl: "data:image/png;base64,aaaa" })).toThrow(
      /audio/i,
    );
    const huge = "a".repeat(Math.ceil(((VOICE_IMPORT_MAX_BYTES + 1000) * 4) / 3));
    expect(() =>
      decodeAudioPayload({ base64: huge, mediaType: "audio/webm" }),
    ).toThrow(/too large/i);
  });
});

describe("voiceRecipeSchema + mapVoiceRecipeToApp", () => {
  it("maps a spoken recipe and overlays categories/tags", () => {
    const recipe = mapVoiceRecipeToApp({
      foundRecipe: true,
      title: "Weeknight Chili",
      servings: 6,
      prepMinutes: 10,
      cookMinutes: 40,
      ingredients: ["1 pound ground beef", "2 cans beans"],
      steps: ["Brown the beef.", "Simmer with beans 40 minutes."],
      notes: "Make ahead for leftovers.",
      categories: ["Dinner", "quick"],
      tags: ["#weeknight", "freezer"],
    });

    expect(recipe.title).toBe("Weeknight Chili");
    expect(recipe.servings).toBe(6);
    expect(recipe.prepNotes).toBe("Make ahead for leftovers.");
    expect(recipe.categories).toEqual(["dinner", "quick"]);
    expect(recipe.tags).toEqual(["weeknight", "freezer"]);
    expect(recipe.ingredients[0]).toMatchObject({
      quantity: 1,
      unit: "lb",
      item: "ground beef",
    });
    expect(recipe.steps).toHaveLength(2);
  });

  it("blanks placeholder strings via photo mapping", () => {
    const recipe = mapVoiceRecipeToApp({
      foundRecipe: true,
      title: "Soup",
      notes: "null",
      book: "none",
      page: "n/a",
      ingredients: ["2 cups broth"],
      steps: ["Simmer."],
      categories: ["unknown"],
      tags: ["None"],
    });
    expect(recipe.prepNotes).toBe("");
    expect(recipe.book).toBe("");
    // "unknown" / "None" blanked before becoming categories/tags
    expect(recipe.categories).not.toContain("unknown");
    expect(recipe.tags).toEqual([]);
  });

  it("throws a voice-friendly error when foundRecipe is false", () => {
    expect(() =>
      mapVoiceRecipeToApp({
        foundRecipe: false,
        title: "",
        ingredients: [],
        steps: [],
      }),
    ).toThrow(/recording/i);
  });

  it("fills schema defaults for sparse output", () => {
    const parsed = voiceRecipeSchema.parse({
      foundRecipe: true,
      title: "Toast",
    });
    expect(parsed.ingredients).toEqual([]);
    expect(parsed.categories).toEqual([]);
    expect(parsed.tags).toEqual([]);
  });
});

describe("mapVoiceStepToText", () => {
  it("returns cleaned step text and blanks placeholders", () => {
    expect(mapVoiceStepToText({ text: "  Whisk until smooth.  " })).toBe(
      "Whisk until smooth.",
    );
    expect(mapVoiceStepToText({ text: "null" })).toBe("");
    expect(mapVoiceStepToText({})).toBe("");
  });
});

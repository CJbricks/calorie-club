/**
 * voiceRecorder.test.js
 * MIME picking, timer, dictated-text append, mic error copy.
 */

import { describe, expect, it } from "vitest";
import {
  appendDictatedText,
  formatRecordingTimer,
  friendlyMicError,
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  mediaTypeWithoutCodecs,
  pickSupportedAudioMimeType,
  VOICE_MIME_CANDIDATES,
} from "@/lib/voiceRecorder";

describe("pickSupportedAudioMimeType", () => {
  it("returns the first supported candidate", () => {
    const Fake = {
      isTypeSupported(type) {
        return type === "audio/webm;codecs=opus";
      },
    };
    expect(pickSupportedAudioMimeType(Fake)).toBe("audio/webm;codecs=opus");
  });

  it("returns empty when nothing is supported", () => {
    expect(pickSupportedAudioMimeType({ isTypeSupported: () => false })).toBe("");
    expect(pickSupportedAudioMimeType(undefined)).toBe("");
  });

  it("lists mp4 before webm for Safari / PWA", () => {
    expect(VOICE_MIME_CANDIDATES[0]).toBe("audio/mp4");
  });
});

describe("mediaTypeWithoutCodecs", () => {
  it("strips codec parameters", () => {
    expect(mediaTypeWithoutCodecs("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(mediaTypeWithoutCodecs("audio/mp4")).toBe("audio/mp4");
  });
});

describe("formatRecordingTimer", () => {
  it("formats m:ss", () => {
    expect(formatRecordingTimer(0)).toBe("0:00");
    expect(formatRecordingTimer(5_000)).toBe("0:05");
    expect(formatRecordingTimer(65_000)).toBe("1:05");
    expect(formatRecordingTimer(3 * 60 * 1000)).toBe("3:00");
  });
});

describe("appendDictatedText", () => {
  it("appends with a space and respects punctuation", () => {
    expect(appendDictatedText("", "Preheat the oven.")).toBe("Preheat the oven.");
    expect(appendDictatedText("Preheat the oven.", "Bake 20 minutes.")).toBe(
      "Preheat the oven. Bake 20 minutes.",
    );
    expect(appendDictatedText("Stir well", "until smooth")).toBe("Stir well until smooth");
    expect(appendDictatedText("Almost done", ".")).toBe("Almost done.");
  });
});

describe("speech recognition support helpers", () => {
  it("detects webkitSpeechRecognition", () => {
    const win = { webkitSpeechRecognition: function Fake() {} };
    expect(getSpeechRecognitionCtor(win)).toBe(win.webkitSpeechRecognition);
    expect(isSpeechRecognitionSupported(win)).toBe(true);
    expect(isSpeechRecognitionSupported({})).toBe(false);
  });
});

describe("friendlyMicError", () => {
  it("maps permission denial", () => {
    expect(friendlyMicError({ name: "NotAllowedError" })).toMatch(/denied/i);
    expect(friendlyMicError({ name: "NotFoundError" })).toMatch(/microphone/i);
  });
});

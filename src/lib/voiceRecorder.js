/**
 * voiceRecorder.js
 * Browser MediaRecorder helpers: MIME picking, timer formatting, text append.
 * Pure helpers are unit-tested; MediaRecorder probing stays injectable.
 */

import {
  VOICE_IMPORT_MAX_BYTES,
  VOICE_IMPORT_MAX_DURATION_MS,
} from "@/lib/voiceImport";

export { VOICE_IMPORT_MAX_BYTES, VOICE_IMPORT_MAX_DURATION_MS };

/** Prefer iPhone Safari / PWA (mp4), then Chrome WebM. */
export const VOICE_MIME_CANDIDATES = [
  "audio/mp4",
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
];

/**
 * Pick the first MediaRecorder MIME type this browser supports.
 * @param {typeof MediaRecorder} [MediaRecorderImpl]
 * @returns {string} MIME type or "" when none match (caller may still try default).
 */
export function pickSupportedAudioMimeType(MediaRecorderImpl = globalThis.MediaRecorder) {
  if (!MediaRecorderImpl?.isTypeSupported) return "";
  for (const type of VOICE_MIME_CANDIDATES) {
    try {
      if (MediaRecorderImpl.isTypeSupported(type)) return type;
    } catch {
      // ignore
    }
  }
  return "";
}

/** Strip codecs for API payload mediaType (audio/webm;codecs=opus → audio/webm). */
export function mediaTypeWithoutCodecs(mimeType) {
  return String(mimeType || "")
    .trim()
    .toLowerCase()
    .split(";")[0]
    .trim();
}

/** Format elapsed ms as m:ss for the live recording timer. */
export function formatRecordingTimer(ms) {
  const totalSec = Math.max(0, Math.floor(Number(ms) / 1000) || 0);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Append dictated words to existing step text with a single space when needed.
 */
export function appendDictatedText(existing, spoken) {
  const a = String(existing || "").trimEnd();
  const b = String(spoken || "").trim();
  if (!b) return a;
  if (!a) return b;
  if (/[.!?]$/.test(a)) return `${a} ${b}`;
  if (/^[.,!?;:]/.test(b)) return `${a}${b}`;
  return `${a} ${b}`;
}

export function getSpeechRecognitionCtor(win = globalThis) {
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(win = globalThis) {
  return Boolean(getSpeechRecognitionCtor(win));
}

/**
 * Read a Blob as a data URL (browser FileReader).
 * @param {Blob} blob
 * @returns {Promise<string>}
 */
export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Couldn’t read that recording."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Friendly mic permission / capture errors for the UI.
 */
export function friendlyMicError(err) {
  const name = String(err?.name || "");
  const message = String(err?.message || err || "");
  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    /permission|denied|not allowed/i.test(message)
  ) {
    return "Microphone access was denied. Allow the mic in your browser settings, or type instead.";
  }
  if (name === "NotFoundError" || /no device|not found/i.test(message)) {
    return "No microphone found on this device.";
  }
  if (name === "NotSupportedError" || /not supported|secure context/i.test(message)) {
    return "Voice recording isn’t supported in this browser.";
  }
  return message || "Couldn’t start the microphone.";
}

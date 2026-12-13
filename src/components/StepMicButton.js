/**
 * StepMicButton.js
 * Compact mic for a cooking step: Web Speech API when available,
 * otherwise MediaRecorder → /api/recipes/from-voice?mode=step (signed-in).
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  appendDictatedText,
  blobToDataUrl,
  friendlyMicError,
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  mediaTypeWithoutCodecs,
  pickSupportedAudioMimeType,
} from "@/lib/voiceRecorder";
import { VOICE_STEP_MAX_BYTES, VOICE_STEP_MAX_DURATION_MS } from "@/lib/voiceImport";

/**
 * @param {{
 *   existingText?: string,
 *   onText: (next: string) => void,
 *   onSessionEnd?: () => void,
 *   label?: string,
 *   disabled?: boolean,
 * }} props
 */
export function StepMicButton({
  existingText = "",
  onText,
  onSessionEnd,
  label = "Dictate",
  disabled = false,
}) {
  const { configured, isSignedIn, household } = useAuth();
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState("");

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const maxTimerRef = useRef(null);
  const existingAtStartRef = useRef("");
  const modeRef = useRef("idle"); // idle | speech | record

  function clearMaxTimer() {
    if (maxTimerRef.current) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }

  function stopStream() {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) stream.getTracks().forEach((t) => t.stop());
  }

  function stopSpeech() {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        // ignore
      }
    }
  }

  function stopRecording() {
    clearMaxTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    } else {
      stopStream();
      mediaRecorderRef.current = null;
    }
  }

  function stopAll({ ended = true } = {}) {
    const wasActive = modeRef.current !== "idle" || listening;
    stopSpeech();
    stopRecording();
    modeRef.current = "idle";
    setListening(false);
    if (ended && wasActive) onSessionEnd?.();
  }

  useEffect(() => {
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function transcribeRecording(blob, mime) {
    if (!configured || !isSignedIn || !household?.id) {
      setHint("Sign in to dictate on this device, or use your keyboard mic.");
      return;
    }
    if (!blob || blob.size === 0) {
      setHint("That clip was empty. Try again.");
      return;
    }
    if (blob.size > VOICE_STEP_MAX_BYTES) {
      setHint("That clip is too long. Try a shorter step.");
      return;
    }

    setBusy(true);
    setHint("");
    try {
      const dataUrl = await blobToDataUrl(blob);
      const mediaType = mediaTypeWithoutCodecs(mime || blob.type || "audio/webm");
      const res = await fetch("/api/recipes/from-voice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "step",
          audio: { dataUrl, mediaType },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Couldn’t transcribe that step.");
      }
      const spoken = String(data.text || "").trim();
      if (!spoken) {
        setHint("Couldn’t catch any words. Try again.");
        return;
      }
      onText(appendDictatedText(existingAtStartRef.current, spoken));
    } catch (err) {
      setHint(err?.message || "Couldn’t transcribe that step.");
    } finally {
      setBusy(false);
    }
  }

  async function startMediaFallback() {
    if (typeof window === "undefined" || !navigator?.mediaDevices?.getUserMedia) {
      if (!configured || !isSignedIn) {
        setHint("Use your phone keyboard mic, or type the step.");
      } else {
        setHint("Voice recording isn’t supported in this browser.");
      }
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setHint("Voice recording isn’t supported in this browser.");
      return;
    }
    if (!configured || !isSignedIn || !household?.id) {
      setHint("Sign in to dictate on this device, or use your keyboard mic.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      modeRef.current = "record";

      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setHint("Recording failed. Try again.");
        stopStream();
        mediaRecorderRef.current = null;
        modeRef.current = "idle";
        setListening(false);
      };
      recorder.onstop = () => {
        clearMaxTimer();
        const blobType =
          recorder.mimeType || mimeType || chunksRef.current[0]?.type || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        stopStream();
        modeRef.current = "idle";
        setListening(false);
        onSessionEnd?.();
        transcribeRecording(blob, blobType);
      };

      recorder.start(250);
      setListening(true);
      setHint("Listening… tap mic to stop.");
      maxTimerRef.current = setTimeout(() => {
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      }, VOICE_STEP_MAX_DURATION_MS);
    } catch (err) {
      stopStream();
      setHint(friendlyMicError(err));
      modeRef.current = "idle";
      setListening(false);
    }
  }

  function startSpeech() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      startMediaFallback();
      return;
    }

    existingAtStartRef.current = existingText;
    setHint("");
    try {
      const recognition = new Ctor();
      recognitionRef.current = recognition;
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = true;
      modeRef.current = "speech";

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const piece = result?.[0]?.transcript || "";
          if (result.isFinal) finalChunk += piece;
          else interim += piece;
        }
        if (finalChunk) {
          existingAtStartRef.current = appendDictatedText(
            existingAtStartRef.current,
            finalChunk,
          );
          onText(
            interim
              ? appendDictatedText(existingAtStartRef.current, interim)
              : existingAtStartRef.current,
          );
        } else if (interim) {
          onText(appendDictatedText(existingAtStartRef.current, interim));
        }
      };

      recognition.onerror = (event) => {
        const code = String(event?.error || "");
        if (code === "not-allowed" || code === "service-not-allowed") {
          setHint(friendlyMicError({ name: "NotAllowedError" }));
          stopAll();
          return;
        }
        if (code === "no-speech") {
          setHint("Didn’t catch that. Tap mic and try again.");
          stopAll();
          return;
        }
        // Abort / network / etc. → fall back to MediaRecorder once.
        stopSpeech();
        modeRef.current = "idle";
        setListening(false);
        startMediaFallback();
      };

      recognition.onend = () => {
        if (modeRef.current === "speech") {
          modeRef.current = "idle";
          setListening(false);
          setHint("");
          onSessionEnd?.();
        }
      };

      recognition.start();
      setListening(true);
      setHint("Listening… tap mic to stop.");
    } catch {
      stopSpeech();
      startMediaFallback();
    }
  }

  function toggle() {
    if (disabled || busy) return;
    if (listening) {
      stopAll();
      setHint("");
      return;
    }
    existingAtStartRef.current = existingText;
    if (isSpeechRecognitionSupported()) {
      startSpeech();
    } else {
      startMediaFallback();
    }
  }

  const pressed = listening;
  const title = busy
    ? "Transcribing…"
    : pressed
      ? "Stop listening"
      : label;

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start" }}>
      <button
        type="button"
        className={`btn btn-ghost step-mic-btn${pressed ? "" : ""}`}
        aria-label={title}
        aria-pressed={pressed}
        title={title}
        disabled={disabled || busy}
        onClick={toggle}
      >
        {busy ? "…" : pressed ? "Stop" : "Mic"}
      </button>
      {hint ? (
        <span
          className="muted"
          role="status"
          style={{ fontSize: "0.8rem", marginTop: 4, maxWidth: 220 }}
        >
          {listening ? <span className="voice-rec-dot" aria-hidden style={{ marginRight: 6 }} /> : null}
          {hint}
        </span>
      ) : null}
    </div>
  );
}

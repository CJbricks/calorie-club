/**
 * VoiceRecordControl.js
 * Tap-to-record / stop with live timer, playback, and re-record.
 * Picks a supported audio MIME for Safari PWA and Chrome.
 */

"use client";

import { useEffect, useRef, useState } from "react";
import {
  blobToDataUrl,
  formatRecordingTimer,
  friendlyMicError,
  mediaTypeWithoutCodecs,
  pickSupportedAudioMimeType,
  VOICE_IMPORT_MAX_BYTES,
  VOICE_IMPORT_MAX_DURATION_MS,
} from "@/lib/voiceRecorder";

/**
 * @param {{
 *   disabled?: boolean,
 *   maxDurationMs?: number,
 *   maxBytes?: number,
 *   onRecordingChange?: (recording: null | { dataUrl: string, mediaType: string, blob: Blob, durationMs: number }) => void,
 * }} props
 */
export function VoiceRecordControl({
  disabled = false,
  maxDurationMs = VOICE_IMPORT_MAX_DURATION_MS,
  maxBytes = VOICE_IMPORT_MAX_BYTES,
  onRecordingChange,
}) {
  const [phase, setPhase] = useState("idle"); // idle | recording | ready
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState("");
  const [playbackUrl, setPlaybackUrl] = useState("");
  const [mediaType, setMediaType] = useState("");

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startedAtRef = useRef(0);
  const tickRef = useRef(null);
  const maxTimerRef = useRef(null);
  const playbackUrlRef = useRef("");

  function clearTimers() {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (maxTimerRef.current) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }

  function stopStream() {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
  }

  function revokePlayback() {
    if (playbackUrlRef.current?.startsWith("blob:")) {
      URL.revokeObjectURL(playbackUrlRef.current);
    }
    playbackUrlRef.current = "";
    setPlaybackUrl("");
  }

  useEffect(() => {
    return () => {
      clearTimers();
      try {
        mediaRecorderRef.current?.state === "recording" &&
          mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
      stopStream();
      revokePlayback();
    };
  }, []);

  async function finishWithBlob(blob, mime, durationMs) {
    stopStream();
    clearTimers();

    if (!blob || blob.size === 0) {
      setError("That recording was empty. Tap record and try again.");
      setPhase("idle");
      onRecordingChange?.(null);
      return;
    }
    if (blob.size > maxBytes) {
      setError(
        `That recording is too large (max about ${Math.round(maxBytes / 100_000) / 10}MB). Try a shorter clip.`,
      );
      setPhase("idle");
      onRecordingChange?.(null);
      return;
    }

    const type = mediaTypeWithoutCodecs(mime || blob.type || "audio/webm");
    revokePlayback();
    const url = URL.createObjectURL(blob);
    playbackUrlRef.current = url;
    setPlaybackUrl(url);
    setMediaType(type);
    setElapsedMs(durationMs);
    setPhase("ready");

    try {
      const dataUrl = await blobToDataUrl(blob);
      onRecordingChange?.({
        dataUrl,
        mediaType: type,
        blob,
        durationMs,
      });
    } catch (err) {
      setError(err?.message || "Couldn’t read that recording.");
      setPhase("idle");
      onRecordingChange?.(null);
    }
  }

  async function startRecording() {
    if (disabled || phase === "recording") return;
    setError("");
    onRecordingChange?.(null);
    revokePlayback();
    setElapsedMs(0);

    if (typeof window === "undefined" || !navigator?.mediaDevices?.getUserMedia) {
      setError("Voice recording isn’t supported in this browser.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setError("Voice recording isn’t supported in this browser.");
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
      startedAtRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError("Recording failed. Try again.");
        clearTimers();
        stopStream();
        setPhase("idle");
        onRecordingChange?.(null);
      };

      recorder.onstop = () => {
        const durationMs = Math.min(
          Date.now() - startedAtRef.current,
          maxDurationMs,
        );
        const blobType =
          recorder.mimeType || mimeType || chunksRef.current[0]?.type || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        finishWithBlob(blob, blobType, durationMs);
      };

      recorder.start(250);
      setPhase("recording");
      tickRef.current = setInterval(() => {
        setElapsedMs(Date.now() - startedAtRef.current);
      }, 200);
      maxTimerRef.current = setTimeout(() => {
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
          setError(`Stopped at ${formatRecordingTimer(maxDurationMs)} (max length).`);
        }
      }, maxDurationMs);
    } catch (err) {
      stopStream();
      setError(friendlyMicError(err));
      setPhase("idle");
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      clearTimers();
      recorder.stop();
    }
  }

  function reRecord() {
    setError("");
    revokePlayback();
    setMediaType("");
    setElapsedMs(0);
    setPhase("idle");
    onRecordingChange?.(null);
  }

  const timerLabel = formatRecordingTimer(
    phase === "recording" ? elapsedMs : elapsedMs,
  );

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
          padding: "12px 0 4px",
        }}
      >
        <button
          type="button"
          className={`btn ${phase === "recording" ? "btn-danger" : "btn-accent"}`}
          disabled={disabled || phase === "ready"}
          onClick={phase === "recording" ? stopRecording : startRecording}
          aria-pressed={phase === "recording"}
          style={{
            minWidth: 160,
            minHeight: 56,
            fontSize: "1.05rem",
            fontWeight: 700,
          }}
        >
          {phase === "recording" ? "Stop" : "Tap to record"}
        </button>

        <div
          role="status"
          aria-live="polite"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontVariantNumeric: "tabular-nums",
            fontWeight: 600,
            fontSize: "1.15rem",
          }}
        >
          {phase === "recording" ? <span className="voice-rec-dot" aria-hidden /> : null}
          <span>{phase === "idle" && !elapsedMs ? "0:00" : timerLabel}</span>
          {phase === "recording" ? (
            <span className="muted" style={{ fontWeight: 500, fontSize: "0.9rem" }}>
              Recording…
            </span>
          ) : null}
        </div>

        <p className="muted" style={{ margin: 0, textAlign: "center", fontSize: "0.9rem" }}>
          Max {formatRecordingTimer(maxDurationMs)}. Speak the title, ingredients,
          and steps.
        </p>
      </div>

      {phase === "ready" && playbackUrl ? (
        <div style={{ marginTop: 12 }}>
          <label className="muted" style={{ display: "block", marginBottom: 6 }}>
            Playback
          </label>
          <audio
            controls
            src={playbackUrl}
            style={{ width: "100%" }}
            preload="metadata"
          />
          {mediaType ? (
            <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
              {mediaType}
            </p>
          ) : null}
          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ marginTop: 10 }}
            disabled={disabled}
            onClick={reRecord}
          >
            Re-record
          </button>
        </div>
      ) : null}

      {error ? (
        <p style={{ color: "var(--danger)", marginTop: 12 }} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

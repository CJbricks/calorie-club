/**
 * share.js
 * Helpers for getting a shopping list off the phone: Web Share, SMS
 * (Messages), clipboard copy, and a plain .txt download. Keeps the text
 * format consistent everywhere — one item per line, checkbox-friendly.
 */

import { formatQuantity, normalizeUnit } from "@/lib/units";
import { groupBySection } from "@/lib/shopping";

/**
 * Build a plain-text shopping list body.
 * Unchecked items only, grouped by store section, one item per line.
 */
export function formatListPlainText(items, { title = "Shopping list", includeChecked = false } = {}) {
  const rows = (items || []).filter((i) => includeChecked || !i.checked);
  if (rows.length === 0) return `${title}\n\n(No items)`;

  const groups = groupBySection(rows);
  const lines = [title, ""];
  for (const group of groups) {
    lines.push(group.label.toUpperCase());
    for (const item of group.items) {
      const qty = formatQuantity(item.quantity);
      const unit = normalizeUnit(item.unit);
      const left = [qty, unit, item.item].filter(Boolean).join(" ");
      const note = item.note ? ` (${item.note})` : "";
      lines.push(`☐ ${left}${note}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

/** Rough platform sniff for sms: URL shape. */
export function detectMobilePlatform() {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

/**
 * Build an sms: URL with a blank recipient and the list in the body.
 * iOS: sms:&body=...
 * Android / others: sms:?body=...
 */
export function buildSmsUrl(bodyText) {
  const encoded = encodeURIComponent(bodyText || "");
  const platform = detectMobilePlatform();
  if (platform === "ios") return `sms:&body=${encoded}`;
  return `sms:?body=${encoded}`;
}

/** Open Messages with the list prefilled (blank recipient). */
export function openSmsWithList(bodyText) {
  const url = buildSmsUrl(bodyText);
  window.location.href = url;
  return url;
}

/**
 * Prefer the Web Share API (great on iPhone → Notes / Reminders).
 * Returns { ok, method } so the UI can fall back.
 */
export async function shareText(text, title = "Shopping list") {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text });
      return { ok: true, method: "share" };
    } catch (err) {
      // User cancelled share sheet — not a hard failure.
      if (err?.name === "AbortError") return { ok: false, method: "share-abort" };
      return { ok: false, method: "share-error", error: err };
    }
  }
  return { ok: false, method: "unsupported" };
}

export async function copyText(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  // Older fallback
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  return ok;
}

export function downloadTextFile(text, filename = "shopping-list.txt") {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

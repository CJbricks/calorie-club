/**
 * share.test.js
 * Plain-text formatting and sms: URL builders for shopping-list export.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSmsUrl, detectMobilePlatform, formatListPlainText } from "@/lib/share";

describe("formatListPlainText", () => {
  it("formats one checkbox line per item", () => {
    const text = formatListPlainText([
      { item: "milk", quantity: 1, unit: "cup", section: "dairy", checked: false },
      { item: "done", quantity: 1, unit: "", section: "other", checked: true },
    ]);
    expect(text).toContain("☐ 1 cup milk");
    expect(text).toContain("DAIRY");
    expect(text).not.toContain("done");
  });
});

describe("buildSmsUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses iOS sms:&body= form", () => {
    vi.stubGlobal("navigator", { userAgent: "iPhone" });
    expect(detectMobilePlatform()).toBe("ios");
    const url = buildSmsUrl("☐ milk\n☐ eggs");
    expect(url.startsWith("sms:&body=")).toBe(true);
    expect(url).toContain(encodeURIComponent("☐ milk\n☐ eggs"));
  });

  it("uses Android sms:?body= form", () => {
    vi.stubGlobal("navigator", { userAgent: "Android" });
    expect(detectMobilePlatform()).toBe("android");
    const url = buildSmsUrl("hello");
    expect(url.startsWith("sms:?body=")).toBe(true);
  });
});

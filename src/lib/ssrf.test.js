/**
 * ssrf.test.js
 * URL / IP guards for recipe import fetches.
 */

import { describe, expect, it } from "vitest";
import {
  assertSafeHttpUrl,
  browserFetchHeaders,
  isBlockedHttpStatus,
  isPrivateIp,
} from "@/lib/ssrf";

describe("isPrivateIp", () => {
  it("flags loopback, RFC1918, and link-local", () => {
    expect(isPrivateIp("127.0.0.1")).toBe(true);
    expect(isPrivateIp("10.0.0.5")).toBe(true);
    expect(isPrivateIp("172.16.1.1")).toBe(true);
    expect(isPrivateIp("192.168.1.10")).toBe(true);
    expect(isPrivateIp("169.254.169.254")).toBe(true);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
    expect(isPrivateIp("::1")).toBe(true);
  });
});

describe("assertSafeHttpUrl", () => {
  it("allows public https URLs", () => {
    const url = assertSafeHttpUrl("https://www.allrecipes.com/recipe/10813/");
    expect(url.hostname).toContain("allrecipes.com");
  });

  it("rejects non-http and localhost", () => {
    expect(() => assertSafeHttpUrl("ftp://example.com")).toThrow(/http/i);
    expect(() => assertSafeHttpUrl("http://localhost/secret")).toThrow(/security/i);
    expect(() => assertSafeHttpUrl("http://127.0.0.1/")).toThrow(/security/i);
    expect(() => assertSafeHttpUrl("http://192.168.0.5/")).toThrow(/security/i);
    expect(() => assertSafeHttpUrl("not a url")).toThrow(/valid link/i);
  });
});

describe("browserFetchHeaders", () => {
  it("sends a Chrome-like UA and Sec-Fetch navigation hints", () => {
    const headers = browserFetchHeaders();
    expect(headers["user-agent"]).toMatch(/Chrome\/131/);
    expect(headers.accept).toMatch(/text\/html/);
    expect(headers["accept-language"]).toMatch(/en-US/);
    expect(headers["sec-fetch-mode"]).toBe("navigate");
    expect(headers["upgrade-insecure-requests"]).toBe("1");
  });
});

describe("isBlockedHttpStatus", () => {
  it("treats paywall / bot-block statuses as blocked", () => {
    expect(isBlockedHttpStatus(402)).toBe(true);
    expect(isBlockedHttpStatus(403)).toBe(true);
    expect(isBlockedHttpStatus(451)).toBe(true);
    expect(isBlockedHttpStatus(200)).toBe(false);
    expect(isBlockedHttpStatus(404)).toBe(false);
  });
});

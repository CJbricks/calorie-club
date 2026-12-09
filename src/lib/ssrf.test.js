/**
 * ssrf.test.js
 * URL / IP guards for recipe import fetches.
 */

import { describe, expect, it } from "vitest";
import { assertSafeHttpUrl, isPrivateIp } from "@/lib/ssrf";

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

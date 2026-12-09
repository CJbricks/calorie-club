/**
 * ssrf.js
 * Guardrails for server-side URL fetches: only http(s), no localhost /
 * private / link-local targets (checked after DNS resolve and on each
 * redirect hop).
 */

import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTS = new Set(["localhost", "metadata.google.internal"]);

/** Current Chrome desktop UA — many recipe CDNs reject bot-style agents. */
export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const DEFAULT_USER_AGENT = BROWSER_USER_AGENT;

/** Realistic browser navigation headers for public recipe pages. */
export function browserFetchHeaders(userAgent = DEFAULT_USER_AGENT) {
  return {
    "user-agent": userAgent,
    accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "accept-language": "en-US,en;q=0.9",
    "accept-encoding": "gzip, deflate, br",
    "cache-control": "no-cache",
    "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "none",
    "sec-fetch-user": "?1",
    "upgrade-insecure-requests": "1",
  };
}

export function isBlockedHttpStatus(status) {
  return status === 401 || status === 402 || status === 403 || status === 451;
}

function ipv4ToInt(ip) {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

function isPrivateIpv4(ip) {
  const n = ipv4ToInt(ip);
  const ranges = [
    [ipv4ToInt("0.0.0.0"), ipv4ToInt("0.255.255.255")],
    [ipv4ToInt("10.0.0.0"), ipv4ToInt("10.255.255.255")],
    [ipv4ToInt("127.0.0.0"), ipv4ToInt("127.255.255.255")],
    [ipv4ToInt("169.254.0.0"), ipv4ToInt("169.254.255.255")],
    [ipv4ToInt("172.16.0.0"), ipv4ToInt("172.31.255.255")],
    [ipv4ToInt("192.168.0.0"), ipv4ToInt("192.168.255.255")],
  ];
  return ranges.some(([start, end]) => n >= start && n <= end);
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
  if (normalized.startsWith("fe80")) return true; // link-local
  // IPv4-mapped IPv6 ::ffff:a.b.c.d
  const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIpv4(mapped[1]);
  return false;
}

/** True when an IP address must not be fetched. */
export function isPrivateIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

/**
 * Validate a user-supplied URL string for outbound fetch.
 * Throws Error with a friendly message on failure.
 */
export function assertSafeHttpUrl(input) {
  let url;
  try {
    url = new URL(String(input || "").trim());
  } catch {
    throw new Error("That doesn’t look like a valid link.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https links are supported.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) throw new Error("That doesn’t look like a valid link.");
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("That link can’t be imported for security reasons.");
  }
  if (net.isIP(host) && isPrivateIp(host)) {
    throw new Error("That link can’t be imported for security reasons.");
  }
  return url;
}

/** Resolve hostname and reject private / link-local addresses. */
export async function assertPublicHostname(hostname) {
  const host = String(hostname || "")
    .replace(/^\[|\]$/g, "")
    .toLowerCase();
  if (!host) throw new Error("That doesn’t look like a valid link.");
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("That link can’t be imported for security reasons.");
    }
    return;
  }
  let records;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("We couldn’t reach that site. Check the link and try again.");
  }
  if (!records.length) {
    throw new Error("We couldn’t reach that site. Check the link and try again.");
  }
  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error("That link can’t be imported for security reasons.");
    }
  }
}

/**
 * Fetch a URL with SSRF checks, timeout, redirect hop validation,
 * and a max response byte size. Returns { url, contentType, text, status }.
 */
export async function fetchPublicUrl(input, options = {}) {
  const {
    timeoutMs = 10000,
    maxBytes = 2_500_000,
    maxRedirects = 5,
    userAgent = DEFAULT_USER_AGENT,
    headers: extraHeaders = {},
  } = options;

  let current = assertSafeHttpUrl(input);
  await assertPublicHostname(current.hostname);

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(current.href, {
        method: "GET",
        redirect: "manual",
        headers: {
          ...browserFetchHeaders(userAgent),
          ...extraHeaders,
        },
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error("That site took too long to respond. Try again, or type the recipe in.");
      }
      throw new Error("We couldn’t reach that site. Check the link and try again.");
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("That site sent a bad redirect.");
      current = assertSafeHttpUrl(new URL(location, current).href);
      await assertPublicHostname(current.hostname);
      continue;
    }

    if (isBlockedHttpStatus(response.status)) {
      const err = new Error(
        "That site blocked us from reading the recipe. Try another link, or type it in.",
      );
      err.code = "SITE_BLOCKED";
      err.status = response.status;
      throw err;
    }
    if (!response.ok) {
      throw new Error("We couldn’t load that page. Try another link, or type the recipe in.");
    }

    const contentType = response.headers.get("content-type") || "";
    const reader = response.body?.getReader?.();
    if (!reader) {
      const text = await response.text();
      if (Buffer.byteLength(text, "utf8") > maxBytes) {
        throw new Error("That page is too large to import.");
      }
      return { url: current.href, contentType, text, status: response.status };
    }

    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
        throw new Error("That page is too large to import.");
      }
      chunks.push(value);
    }
    const text = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
    return { url: current.href, contentType, text, status: response.status };
  }

  throw new Error("That site redirected too many times.");
}

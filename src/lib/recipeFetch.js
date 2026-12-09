/**
 * recipeFetch.js
 * Fetch a public recipe page with SSRF-safe direct fetch, then free
 * reader / archive fallbacks when publishers block datacenter traffic.
 */

import { spawn } from "node:child_process";
import {
  assertSafeHttpUrl,
  BROWSER_USER_AGENT,
  fetchPublicUrl,
  isBlockedHttpStatus,
} from "@/lib/ssrf";

const JINA_PREFIX = "https://r.jina.ai/";
const WAYBACK_AVAILABLE = "https://archive.org/wayback/available";
const WAYBACK_CDX = "https://web.archive.org/cdx/search/cdx";
const ARCHIVE_HOST_RE = /^(?:www\.)?(?:web\.)?archive\.org$/i;

function blockedError(message) {
  const err = new Error(
    message || "That site blocked us from reading the recipe. Try another link, or type it in.",
  );
  err.code = "SITE_BLOCKED";
  return err;
}

/** Build the Jina Reader URL for an already-validated public page. */
export function jinaReaderUrl(pageUrl) {
  const url = assertSafeHttpUrl(pageUrl);
  return `${JINA_PREFIX}${url.href}`;
}

/** Wayback "available" lookup for an already-validated public page. */
export function waybackAvailableUrl(pageUrl) {
  const url = assertSafeHttpUrl(pageUrl);
  const lookup = new URL(WAYBACK_AVAILABLE);
  lookup.searchParams.set("url", url.href);
  return lookup.href;
}

/** CDX index lookup — more reliable than /available when that API times out. */
export function waybackCdxUrl(pageUrl) {
  const url = assertSafeHttpUrl(pageUrl);
  const lookup = new URL(WAYBACK_CDX);
  lookup.searchParams.set("url", url.href);
  lookup.searchParams.set("output", "json");
  lookup.searchParams.set("fl", "timestamp,original,statuscode");
  lookup.searchParams.set("filter", "statuscode:200");
  // Negative limit = reverse chrono, so we get a recent capture with JSON-LD.
  lookup.searchParams.set("limit", "-1");
  return lookup.href;
}

/** Prefer the raw archived bytes (`id_`) so JSON-LD is intact. */
export function waybackRawSnapshotUrl(snapshotUrl) {
  const url = new URL(String(snapshotUrl || "").trim());
  if (!/\.archive\.org$/i.test(url.hostname) && url.hostname !== "web.archive.org") {
    throw new Error("Unexpected archive host.");
  }
  // https://web.archive.org/web/20250415121942/https://example.com/
  // → …/web/20250415121942id_/https://example.com/
  url.pathname = url.pathname.replace(
    /\/web\/(\d{8,14})(?:[a-z]{0,3}_?)?\//i,
    "/web/$1id_/",
  );
  return url.href;
}

export function waybackSnapshotUrlFromTimestamp(pageUrl, timestamp) {
  const url = assertSafeHttpUrl(pageUrl);
  const ts = String(timestamp || "").replace(/\D/g, "");
  if (ts.length < 8) throw new Error("No archived copy of that recipe was available.");
  return `https://web.archive.org/web/${ts}id_/${url.href}`;
}

function extractJinaHtml(payload) {
  if (!payload || typeof payload !== "object") return "";
  const data = payload.data && typeof payload.data === "object" ? payload.data : payload;
  return String(data.html || data.content || "");
}

function extractJinaText(payload) {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return "";
  const data = payload.data && typeof payload.data === "object" ? payload.data : payload;
  return String(data.content || data.text || data.markdown || "");
}

/**
 * Fetch via r.jina.ai. Prefers HTML (JSON-LD), falls back to plain text /
 * markdown body. Only call after the target URL passed SSRF checks.
 */
export async function fetchViaJinaReader(pageUrl, options = {}) {
  const { timeoutMs = 20000, maxBytes = 2_500_000 } = options;
  const readerUrl = jinaReaderUrl(pageUrl);

  const page = await fetchPublicUrl(readerUrl, {
    timeoutMs,
    maxBytes,
    headers: {
      accept: "application/json",
      "x-return-format": "html",
      "x-timeout": "15",
    },
  });

  let payload;
  try {
    payload = JSON.parse(page.text);
  } catch {
    // Plain-text reader response.
    if (page.text && page.text.length > 40) {
      return {
        url: assertSafeHttpUrl(pageUrl).href,
        contentType: "text/plain",
        text: page.text,
        via: "jina",
      };
    }
    throw new Error("We couldn’t read that page through the backup reader.");
  }

  const code = Number(payload.code || payload.status || 0);
  if (code === 451 || payload.status === 45101 || /excluded from Jina/i.test(String(payload.message || ""))) {
    throw blockedError(
      "That site blocked automated readers from fetching the recipe. Paste the text below, or type it in.",
    );
  }
  if (isBlockedHttpStatus(code) || (code >= 400 && code !== 200 && !payload.data)) {
    throw blockedError();
  }

  const html = extractJinaHtml(payload);
  const htmlLooksLikeChallenge =
    /just a moment|cf-browser-verification|attention required|enable javascript and cookies/i.test(
      html,
    );
  const htmlLooksLikeRecipe =
    !htmlLooksLikeChallenge &&
    html &&
    (/recipeIngredient|application\/ld\+json|itemtype=["'][^"']*Recipe["']/i.test(html) ||
      (html.length > 2000 && /<html/i.test(html)));

  if (htmlLooksLikeRecipe) {
    return {
      url: assertSafeHttpUrl(pageUrl).href,
      contentType: "text/html",
      text: html,
      via: "jina",
    };
  }

  // Retry as plain markdown / text — helps when the HTML mirror is a CF interstitial.
  const textPage = await fetchPublicUrl(readerUrl, {
    timeoutMs,
    maxBytes,
    headers: {
      accept: "text/plain",
      "x-return-format": "markdown",
      "x-timeout": "15",
    },
  });
  const text = textPage.text?.trim() ? textPage.text : extractJinaText(payload);
  if (!text || text.length < 40 || /just a moment|enable javascript and cookies/i.test(text)) {
    throw new Error("We couldn’t read that page through the backup reader.");
  }
  return {
    url: assertSafeHttpUrl(pageUrl).href,
    contentType: "text/plain",
    text,
    via: "jina",
  };
}

/**
 * Some archive edges rate-limit Node/undici TLS fingerprints with 429 while
 * still serving curl. Only used for archive.org hosts after SSRF checks.
 */
export function fetchArchiveUrlWithCurl(input, options = {}) {
  const { timeoutMs = 20000, maxBytes = 2_500_000 } = options;
  const url = assertSafeHttpUrl(input);
  if (!ARCHIVE_HOST_RE.test(url.hostname)) {
    return Promise.reject(new Error("curl fallback is only allowed for archive.org."));
  }

  return new Promise((resolve, reject) => {
    const args = [
      "-fsSL",
      "--max-time",
      String(Math.ceil(timeoutMs / 1000)),
      "-A",
      BROWSER_USER_AGENT,
      "-H",
      "Accept: text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      "-H",
      "Accept-Language: en-US,en;q=0.9",
      "--compressed",
      url.href,
    ];
    const child = spawn("curl", args, { stdio: ["ignore", "pipe", "pipe"] });
    const chunks = [];
    let total = 0;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      try {
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
      reject(err);
    };

    child.stdout.on("data", (buf) => {
      total += buf.length;
      if (total > maxBytes) {
        fail(new Error("That page is too large to import."));
        return;
      }
      chunks.push(buf);
    });
    child.stderr.on("data", () => {
      // curl progress / errors collected via exit code
    });
    child.on("error", (err) => {
      fail(
        new Error(
          err?.code === "ENOENT"
            ? "Archive fallback unavailable in this environment."
            : "We couldn’t load an archived copy of that recipe.",
        ),
      );
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      if (code !== 0) {
        reject(new Error("We couldn’t load an archived copy of that recipe."));
        return;
      }
      resolve({
        url: url.href,
        contentType: "text/html",
        text: Buffer.concat(chunks).toString("utf8"),
        status: 200,
      });
    });
  });
}

async function resolveWaybackSnapshotHref(pageUrl, options = {}) {
  const { timeoutMs = 20000 } = options;

  try {
    const available = await fetchPublicUrl(waybackAvailableUrl(pageUrl), {
      timeoutMs: Math.min(timeoutMs, 12000),
      maxBytes: 200_000,
      headers: { accept: "application/json" },
    });
    const payload = JSON.parse(available.text);
    const closest = payload?.archived_snapshots?.closest;
    if (closest?.available && closest.url) {
      try {
        return waybackRawSnapshotUrl(closest.url).replace(/^http:\/\//i, "https://");
      } catch {
        return String(closest.url).replace(/^http:\/\//i, "https://");
      }
    }
  } catch {
    // Fall through to CDX — /available often times out under load.
  }

  const candidates = [pageUrl];
  try {
    const parsed = assertSafeHttpUrl(pageUrl);
    if (parsed.hostname.startsWith("www.")) {
      const noWww = new URL(parsed.href);
      noWww.hostname = parsed.hostname.slice(4);
      candidates.push(noWww.href);
    } else {
      const withWww = new URL(parsed.href);
      withWww.hostname = `www.${parsed.hostname}`;
      candidates.push(withWww.href);
    }
  } catch {
    // keep original only
  }

  for (const candidate of candidates) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let rows;
      try {
        const cdx = await fetchPublicUrl(waybackCdxUrl(candidate), {
          timeoutMs: Math.min(timeoutMs, 15000),
          maxBytes: 200_000,
          headers: { accept: "application/json" },
        });
        // Archive.org occasionally returns an HTML outage page.
        if (/^\s*</.test(cdx.text)) {
          throw new Error("Archive index temporarily unavailable.");
        }
        rows = JSON.parse(cdx.text);
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 750));
          continue;
        }
        break;
      }
      // [["timestamp","original","statuscode"],["20250415121942","https://...", "200"]]
      const hit = Array.isArray(rows) ? rows.find((row, i) => i > 0 && row?.[0]) : null;
      if (hit?.[0]) {
        return waybackSnapshotUrlFromTimestamp(candidate, hit[0]);
      }
      break;
    }
  }

  throw new Error("No archived copy of that recipe was available.");
}

async function loadWaybackSnapshot(snapshotHref, options = {}) {
  const { timeoutMs = 20000, maxBytes = 2_500_000 } = options;
  let snapshot;
  let fetchErr;
  try {
    snapshot = await fetchPublicUrl(snapshotHref, { timeoutMs, maxBytes });
  } catch (err) {
    fetchErr = err;
  }

  const needsCurl =
    !snapshot?.text ||
    snapshot.text.length < 100 ||
    /429 Too Many Requests/i.test(snapshot?.text?.slice(0, 500) || "");

  if (needsCurl) {
    try {
      snapshot = await fetchArchiveUrlWithCurl(snapshotHref, { timeoutMs, maxBytes });
    } catch (curlErr) {
      throw fetchErr || curlErr;
    }
  }
  return snapshot;
}

/**
 * Fetch a Wayback Machine snapshot for an already-validated public URL.
 */
export async function fetchViaWayback(pageUrl, options = {}) {
  const snapshotHref = await resolveWaybackSnapshotHref(pageUrl, options);
  const snapshot = await loadWaybackSnapshot(snapshotHref, options);

  return {
    url: assertSafeHttpUrl(pageUrl).href,
    contentType: snapshot.contentType || "text/html",
    text: snapshot.text,
    via: "wayback",
  };
}

function isNoRecipeError(err) {
  return /No recipe found/i.test(err?.message || "");
}

function isSecurityError(err) {
  return /security|localhost|private/i.test(err?.message || "");
}

/**
 * Direct fetch, then Jina, then Wayback. `tryParse` should throw on failure
 * (e.g. no recipe). Returns { page, recipe, via }.
 */
export async function fetchRecipePage(pageUrl, tryParse, options = {}) {
  const url = assertSafeHttpUrl(pageUrl).href;
  const errors = [];

  const attempts = [
    {
      via: "direct",
      run: async () => {
        const page = await fetchPublicUrl(url, options);
        return { ...page, via: "direct" };
      },
    },
    {
      via: "jina",
      run: () => fetchViaJinaReader(url, options),
    },
    {
      via: "wayback",
      run: () => fetchViaWayback(url, options),
    },
  ];

  for (const attempt of attempts) {
    try {
      const page = await attempt.run();
      const recipe = tryParse(page);
      return { page, recipe, via: page.via || attempt.via };
    } catch (err) {
      if (isSecurityError(err)) throw err;
      errors.push(`${attempt.via}: ${err?.message || "failed"}`);
      // Continue — blocked / empty / archive miss → next fallback.
      if (err?.code === "SITE_BLOCKED" || isNoRecipeError(err) || err) {
        continue;
      }
    }
  }

  const err = new Error(
    "That site blocked us from reading the recipe. Paste the recipe text below, or type it in.",
  );
  err.code = "SITE_BLOCKED";
  err.details = errors;
  throw err;
}

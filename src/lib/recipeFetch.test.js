/**
 * recipeFetch.test.js
 * URL builders and Wayback snapshot rewriting for recipe import fallbacks.
 */

import { describe, expect, it } from "vitest";
import {
  fetchArchiveUrlWithCurl,
  jinaReaderUrl,
  waybackAvailableUrl,
  waybackCdxUrl,
  waybackRawSnapshotUrl,
  waybackSnapshotUrlFromTimestamp,
} from "@/lib/recipeFetch";

describe("jinaReaderUrl", () => {
  it("prefixes a validated https recipe URL", () => {
    expect(jinaReaderUrl("https://www.budgetbytes.com/homemade-pasta/")).toBe(
      "https://r.jina.ai/https://www.budgetbytes.com/homemade-pasta/",
    );
  });

  it("rejects private targets before building a reader URL", () => {
    expect(() => jinaReaderUrl("http://127.0.0.1/secret")).toThrow(/security/i);
  });
});

describe("wayback helpers", () => {
  it("builds availability and CDX lookup URLs", () => {
    const href = waybackAvailableUrl("https://www.allrecipes.com/recipe/25228/kugel/");
    expect(href).toContain("https://archive.org/wayback/available?");
    expect(href).toContain(encodeURIComponent("https://www.allrecipes.com/recipe/25228/kugel/"));
    const cdx = waybackCdxUrl("https://www.allrecipes.com/recipe/25228/kugel/");
    expect(cdx).toContain("web.archive.org/cdx/search/cdx");
    expect(cdx).toContain("limit=-1");
    expect(
      waybackSnapshotUrlFromTimestamp(
        "https://www.allrecipes.com/recipe/25228/kugel/",
        "20250415121942",
      ),
    ).toBe(
      "https://web.archive.org/web/20250415121942id_/https://www.allrecipes.com/recipe/25228/kugel/",
    );
  });

  it("rewrites snapshot URLs to raw id_ mode", () => {
    expect(
      waybackRawSnapshotUrl(
        "http://web.archive.org/web/20250415121942/https://www.allrecipes.com/recipe/25228/kugel/",
      ),
    ).toBe(
      "http://web.archive.org/web/20250415121942id_/https://www.allrecipes.com/recipe/25228/kugel/",
    );
    expect(
      waybackRawSnapshotUrl(
        "https://web.archive.org/web/20250415121942if_/https://www.allrecipes.com/recipe/25228/kugel/",
      ),
    ).toContain("20250415121942id_/");
  });

  it("does not allow curl fallback for non-archive hosts", async () => {
    await expect(fetchArchiveUrlWithCurl("https://www.allrecipes.com/recipe/25228/kugel/")).rejects.toThrow(
      /archive\.org/i,
    );
  });
});

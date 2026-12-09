/**
 * api/recipes/from-link/route.js
 * Server-side recipe import: fetch a public http(s) page (SSRF-safe),
 * parse schema.org Recipe JSON-LD, and return a Calorie Club draft.
 */

import { importRecipeFromHtml } from "@/lib/recipeImport";
import { fetchPublicUrl } from "@/lib/ssrf";

export const runtime = "nodejs";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That doesn’t look like a valid link." }, { status: 400 });
  }

  const url = String(body?.url || "").trim();
  if (!url) {
    return Response.json({ error: "Paste a recipe link first." }, { status: 400 });
  }

  try {
    const page = await fetchPublicUrl(url, { timeoutMs: 10000, maxBytes: 1_500_000 });
    if (!/html|xml|text\/plain/i.test(page.contentType) && page.contentType) {
      // Still try — some CDNs omit/mangle content-type.
    }
    const draft = importRecipeFromHtml(page.text, page.url);
    return Response.json({ recipe: draft, sourceUrl: page.url });
  } catch (err) {
    const message = err?.message || "Import failed.";
    const status = /security|localhost|private/i.test(message)
      ? 400
      : /No recipe found/i.test(message)
        ? 422
        : /blocked|403|401/i.test(message)
          ? 502
          : 400;
    return Response.json({ error: message }, { status });
  }
}

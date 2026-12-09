/**
 * api/recipes/from-link/route.js
 * Server-side recipe import: fetch a public http(s) page (SSRF-safe),
 * with reader/archive fallbacks when publishers block bots, then parse
 * schema.org Recipe JSON-LD (or plain recipe text) into a draft.
 */

import { fetchRecipePage } from "@/lib/recipeFetch";
import { importRecipeFromPage } from "@/lib/recipeImport";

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
    const { recipe, page, via } = await fetchRecipePage(
      url,
      (fetched) => importRecipeFromPage(fetched),
      { timeoutMs: 15000, maxBytes: 2_500_000 },
    );
    return Response.json({
      recipe,
      sourceUrl: recipe.sourceUrl || page.url || url,
      via,
    });
  } catch (err) {
    const message = err?.message || "Import failed.";
    const status = /security|localhost|private/i.test(message)
      ? 400
      : /No recipe found|Couldn’t find ingredients/i.test(message)
        ? 422
        : err?.code === "SITE_BLOCKED" || /blocked|403|401|402|451/i.test(message)
          ? 502
          : 400;
    return Response.json(
      {
        error: message,
        canPaste: status === 502 || status === 422 || /paste|type it in/i.test(message),
      },
      { status },
    );
  }
}

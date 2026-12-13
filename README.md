# Calorie Club

A mobile-first recipe, meal-plan, and shopping-list web app for the kitchen.
Built for CJ’s wife to use on her phone (about 390px wide), with a layout that
also widens cleanly on tablet and desktop.

**Title / description:** Calorie Club — *A meal planner for busy families.*

## Stack

- Plain JavaScript (no TypeScript)
- Next.js App Router + React 19
- Chakra UI v3 (`createSystem`) for theming
- Vitest for unit tests
- Local IndexedDB storage (always available)
- Optional family sharing via Supabase (magic-link auth + household sync)
- Deploys on Vercel with **no env vars required** (local-only until Supabase is linked)

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm test      # unit tests
npm run lint  # eslint
npm run build # production build
npm start     # serve the build
```

## What each part does

### Top navigation (3 items)

| Item | Route | Purpose |
|------|-------|---------|
| **Recipe Book** | `/` | Saved recipes: categories, search, favorites, add/view/edit/cook |
| **Meal Plan** | `/plan` | Week calendar (default) / month toggle; dinners + prep notes; shopping jump |
| **Shopping List** | `/shopping` | Build a list from a date range of the plan |

Account / family sharing lives at `/account` (header person icon). Settings / backups stay at `/settings` (footer link). The top bar keeps three nav items.

### Features

- **Recipe Book categories** — Breakfast, Dinner, Desserts, Quick Meal Ideas (multi-select). Free-form tags are secondary.
- **Usage tracking** — “We made this” plus auto-log of past meal-plan days; shows “Made N times, last on…”, Family Favorites sort, undo.
- **What do we eat tonight?** — Family Favorite suggestions or a Try Something New quiz that opens recipe-site searches and can save a recipe from a pasted link (title + URL + category for now).
- **Recipes** — photo (local), servings, times, calories/serving, ingredients, steps, prep notes, optional cookbook book/page. Add via type-in, link, paste text, **From photo**, or **Speak it** (signed-in household; vision/audio via Vercel AI Gateway). Cooking steps also have a mic for dictation. Cook mode scales servings, checks off steps/ingredients, wake lock when supported.
- **Meal plan** — breakfast / lunch / dinner / snack. Thumb-friendly day sheet.
- **Shopping list** — combine/scale ingredients, store sections, Save to Phone (Web Share), Text List (`sms:`), Copy, Download .txt, save in app.
- **Data** — IndexedDB via `src/lib/storage.js`. Export / import JSON. Sample recipes on first run.
- **Family sharing** — optional Supabase household sync (see `SUPABASE_SETUP.md`). Without env vars the app stays local-only.
- **PWA** — manifest + icons for Add to Home Screen.

### Folder map

```
src/app/           Next.js routes (Recipe Book, plan, shopping, settings, cook)
src/components/    Shell, hero, tonight picker, forms, bottom sheet, data provider
src/lib/           Storage, dates, units, ingredients, shopping, plan, share, eaten, tonight, seed, theme
public/            Manifest, icons, hero image
```

Every file under `src/` starts with a short plain-English header comment.

### Design notes

Look borrowed from chamonixhouse.com: cream `#FAF3DE`, charcoal `#2E2C2C`, accent `#EB4622`, Libre Bodoni headings, Libre Franklin UI, square buttons, 12px photo/card radius. Phone-first: large tap targets (44px+), sticky primary actions, safe-area insets, bottom sheets, no hover-only actions.

## Photos & credits

- Hero (`public/hero-kitchen.jpg`): [Soroush Karimi](https://unsplash.com/@soroushkarimi) on Unsplash. Cover crop uses `object-position: 38% 45%` for phone.
- Share / Open Graph (`src/app/opengraph-image.jpg`, `twitter-image.jpg`): [Becca Tapert](https://unsplash.com/@beccatapert) on Unsplash. Alt text: “Calorie Club”.

## Photo & voice import (AI Gateway)

`POST /api/recipes/from-photo` reads up to 4 resized JPEGs with a vision model and
returns a draft for the recipe form. `POST /api/recipes/from-voice` does the same
from a spoken recording (`mode: "recipe"`), or transcribes one cooking step
(`mode: "step"`). Both require a signed-in Supabase household and share the
`check_photo_import_quota` / `try_consume_photo_import` daily counter (see
`SUPABASE_SETUP.md`). Photos and audio are never stored.

**Auth**

- On Vercel: use deployment **OIDC** (no API key). Enable the project’s OIDC token
  if the team hasn’t already (`VERCEL_OIDC_TOKEN` is injected automatically).
- Locally: set `AI_GATEWAY_API_KEY` in `.env.local` (create a key in the Vercel
  dashboard → AI Gateway). The AI SDK uses that key when OIDC isn’t present.

**Optional env**

| Name | Purpose |
|------|---------|
| `PHOTO_IMPORT_MODEL` | Gateway model id for photos (default `google/gemini-2.5-flash`) |
| `VOICE_IMPORT_MODEL` | Gateway model id for voice (falls back to `PHOTO_IMPORT_MODEL`, then Gemini 2.5 Flash) |
| `AI_GATEWAY_API_KEY` | Local / non-Vercel auth fallback |

Both routes set `providerOptions.gateway.disallowPromptTraining: true` (Hobby-safe;
do not enable zero data retention, which needs a paid plan or purchased Gateway
credits). Households are capped at **25** successful AI imports per UTC day —
failed reads do not consume a slot.

## Later (not in v1)

In-app search results from recipe sites beyond link/paste/photo import remain open.

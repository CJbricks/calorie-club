# Calorie Club

A mobile-first recipe, meal-plan, and shopping-list web app for the kitchen.
Built for CJ’s wife to use on her phone (about 390px wide), with a layout that
also widens cleanly on tablet and desktop.

## Stack

- Plain JavaScript (no TypeScript)
- Next.js App Router + React 19
- Chakra UI v3 (`createSystem`) for theming
- Vitest for unit tests
- Local IndexedDB storage (swap-ready for a cloud DB later)
- Deploys on Vercel with **no env vars required**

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
| **Recipe Book** | `/` | Saved recipes: search, add, view, edit, cook mode |
| **Meal Plan** | `/plan` | Week calendar (default) / month toggle; this week’s dinners + prep notes; jump to shopping list for the week |
| **Create Shopping List** | `/shopping` | Build a list from a date range of the plan |

Settings / backup live at `/settings` (linked from a recipe detail), so the top bar stays at three items.

### Features

- **Recipes** — title, photo (local), servings, prep/cook time, calories/serving, ingredients, steps, prep notes, categories. Cook mode scales servings, checks off steps/ingredients, and requests a screen wake lock when the browser supports it.
- **Meal plan** — assign recipes to breakfast / lunch / dinner / snack. Thumb-friendly day sheet instead of a centered modal.
- **Shopping list** — combines like ingredients (same item + compatible units), scales by planned servings, groups by store section (keyword guess, editable). Export actions:
  - **Save to Phone** — Web Share API (Notes / Reminders on iPhone)
  - **Text List** — opens Messages via `sms:` with the list in the body (blank recipient)
  - **Copy** / **Download .txt** — fallbacks
  - **Save inside app** — keeps a copy in IndexedDB
- **Data** — IndexedDB behind `src/lib/storage.js`. Export / import full JSON backups. First run seeds a few sample recipes (removable in Settings).
- **PWA** — `public/manifest.webmanifest` + icons for Add to Home Screen.
- **Hero** — home landing uses `public/hero-kitchen.jpg` (replace with the real warm kitchen photo when ready; shipping placeholder is a warm charcoal gradient).

### Folder map

```
src/app/           Next.js routes (Recipe Book, plan, shopping, settings, cook)
src/components/    Shell, hero, forms, bottom sheet, data provider
src/lib/           Storage, dates, units, ingredients, shopping, plan, share, seed, theme
public/            Manifest, icons, hero image
```

Every file under `src/` starts with a short plain-English header comment.

### Design notes

Look borrowed from chamonixhouse.com: cream `#FAF3DE`, charcoal `#2E2C2C`, accent `#EB4622`, Libre Bodoni headings, Libre Franklin UI, square buttons, 12px photo/card radius. Phone-first: large tap targets (44px+), sticky primary actions, safe-area insets, bottom sheets, no hover-only actions.

## Hero photo

`public/hero-kitchen.jpg` — warm kitchen photo of a couple cooking at a gas
range. Credit: [Soroush Karimi](https://unsplash.com/@soroushkarimi) on Unsplash
(also linked in the app footer and Settings → About). The home hero uses
`next/image` with `object-fit: cover` and `object-position: 38% 45%` so a short
390px-wide crop keeps the people in frame.

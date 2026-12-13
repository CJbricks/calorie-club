# Supabase setup for Calorie Club family sharing

The app keeps working in **local-only mode** until a public Supabase URL and key exist.

Accepted env names (Marketplace may set several of these):

- URL: `NEXT_PUBLIC_SUPABASE_URL` (fallback: `SUPABASE_URL`)
- Key: `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (fallback: `SUPABASE_ANON_KEY`)

## Easiest path: Vercel Marketplace → Supabase

Project: **calorie-club** on team **CJ Christian's projects**  
Production URL: https://calorieclub.app  
(Legacy host `calorie-club-plum.vercel.app` permanently redirects to the production domain.)

### 1. Add Supabase from Vercel

1. Open the [Vercel dashboard](https://vercel.com/dashboard) and select team **CJ Christian's projects**.
2. Open project **calorie-club**.
3. Go to the **Integrations** / **Marketplace** tab.
4. Search for **Supabase** and click **Add** / **Install**.
5. Choose **Create new Supabase project** (or connect an existing one).
6. Approve linking so Vercel injects the Supabase URL + anon/publishable key into Preview + Production.
7. Redeploy the latest production (or push any commit) so the new env vars are live.

### 2. Turn on email magic links

1. Open the linked project in the [Supabase dashboard](https://supabase.com/dashboard).
2. Go to **Authentication → Providers → Email**.
3. Enable **Email** and turn on **Magic link** (passwordless).
4. Disable password sign-up if you want magic-link only (recommended).

### 3. Add redirect URLs

In Supabase: **Authentication → URL Configuration**

**Site URL**

```text
https://calorieclub.app
```

**Redirect URLs** (add all of these)

```text
https://calorieclub.app/auth/callback
https://calorieclub.app/**
https://*-cj-christians-projects.vercel.app/auth/callback
https://*-cj-christians-projects.vercel.app/**
http://localhost:3000/auth/callback
http://localhost:3000/**
```

The `*` preview patterns cover Vercel preview deployments. Localhost is for development.

### 4. Run the combined SQL (once)

1. In Supabase, open **SQL → New query**.
2. Paste the full contents of [`supabase/setup_all.sql`](supabase/setup_all.sql).
3. Click **Run**. Safe to re-run.
4. Confirm tables exist under **Table Editor**:  
   `households`, `household_members`, `recipes`, `meal_entries`, `eaten_log`, `shopping_state`, `photo_import_usage`.

Individual migration files under `supabase/migrations/` remain for reference; `setup_all.sql` is the one to paste.

If the project already ran an older `setup_all.sql`, also run:

- [`supabase/migrations/20261209_create_household_rpc.sql`](supabase/migrations/20261209_create_household_rpc.sql)
  so household create is atomic (and `households_select` matches the live policy).
- [`supabase/migrations/20261209_revoke_invite_lookup_anon.sql`](supabase/migrations/20261209_revoke_invite_lookup_anon.sql)
  so `find_household_by_invite` is signed-in only (`anon` cannot execute it).
- [`supabase/migrations/20261209_recipe_book_page_photo_import.sql`](supabase/migrations/20261209_recipe_book_page_photo_import.sql)
  for optional recipe `book` / `page` columns, `photo_import_usage`, and
  `try_consume_photo_import` (25 photo imports per household per UTC day).
- [`supabase/migrations/20261209_photo_import_check_quota.sql`](supabase/migrations/20261209_photo_import_check_quota.sql)
  for `check_photo_import_quota` so the API can check the daily cap before the
  vision call and only consume a slot after a successful read (**not applied to
  live yet — run this in the Supabase SQL editor**).
- [`supabase/migrations/20261209_backfill_is_sample.sql`](supabase/migrations/20261209_backfill_is_sample.sql)
  so known starter recipes are marked `is_sample` for meal-plan Reset.

## Photo & voice import (Vercel AI Gateway)

After the SQL above is applied:

1. On the Vercel project **calorie-club**, ensure **OIDC** is available for
   deployments (AI Gateway uses the deployment OIDC token — no key needed in
   Production/Preview). Open team AI Gateway
   (https://vercel.com/cj-christians-projects/~/ai-gateway) and **add a credit
   card** so free/paid Gateway credit can be used — without that, vision/audio
   calls return 403.
2. Optional: set `PHOTO_IMPORT_MODEL` (default `google/gemini-2.5-flash`) and/or
   `VOICE_IMPORT_MODEL` (falls back to `PHOTO_IMPORT_MODEL`, then Gemini 2.5 Flash).
3. For local `npm run dev`, set `AI_GATEWAY_API_KEY` in `.env.local` (OIDC is
   automatic only on Vercel deployments).

Photos and audio sent to `/api/recipes/from-photo` and `/api/recipes/from-voice`
are processed in memory and never written to Supabase Storage or recipe rows.
Voice import reuses the same `photo_import_usage` daily quota RPCs — no extra
migration.

### 5. Smoke-check in the app

1. Open production (or a preview that has the env vars).
2. Open the header **Account** icon (or **Sign in** / `/account`).
3. Enter an email → open the sign-in link on the phone, in the **same browser**.
4. First sign-in creates a household. Share the invite link/code with your partner.
5. On first sign-in, if the phone already has recipes in IndexedDB, accept the **upload local data** prompt once.

## Manual env vars (if not using Marketplace)

In Vercel → Project → Settings → Environment Variables, set:

| Name | Value |
|------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase `anon` / publishable key |

Apply to Production and Preview, then redeploy.

## Local development

Create `.env.local` (not committed):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
# or: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Without those vars, `npm run dev` stays on the current IndexedDB-only behavior.

-- Ensure starter recipes are marked is_sample so Reset / Settings never
-- confuse them with user-created or imported recipes.
-- Safe to re-run: ADD COLUMN IF NOT EXISTS + idempotent UPDATE.

alter table public.recipes
  add column if not exists is_sample boolean not null default false;

update public.recipes
set is_sample = true
where id in (
  'sample-sheet-pan-chicken',
  'sample-overnight-oats',
  'sample-taco-salad',
  'sample-skillet-brownies'
);

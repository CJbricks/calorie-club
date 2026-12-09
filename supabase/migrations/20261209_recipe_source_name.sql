-- Additive: site name for imported / linked recipes (PR #6).
-- Compatible if PR #6 merges before or after this branch.

alter table public.recipes
  add column if not exists source_name text not null default '';

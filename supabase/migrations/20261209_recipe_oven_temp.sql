-- Additive: oven temp fields for recipes (safe if base migration already ran).
-- Cook time continues to use cook_minutes. Compatible with PR #5 local fields.

alter table public.recipes
  add column if not exists oven_temp text not null default '';

alter table public.recipes
  add column if not exists oven_temp_unit text not null default 'F';

-- Keep unit constrained without failing if the check already exists.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'recipes_oven_temp_unit_check'
  ) then
    alter table public.recipes
      add constraint recipes_oven_temp_unit_check
      check (oven_temp_unit in ('F', 'C'));
  end if;
end $$;

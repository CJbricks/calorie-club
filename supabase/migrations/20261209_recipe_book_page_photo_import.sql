-- Additive: optional cookbook citation (book + page) and per-household
-- daily photo-import usage cap for /api/recipes/from-photo.

alter table public.recipes
  add column if not exists book text not null default '';

alter table public.recipes
  add column if not exists page text not null default '';

create table if not exists public.photo_import_usage (
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (household_id, day)
);

create index if not exists photo_import_usage_day_idx
  on public.photo_import_usage (day);

alter table public.photo_import_usage enable row level security;

drop policy if exists photo_import_usage_select on public.photo_import_usage;
create policy photo_import_usage_select on public.photo_import_usage
  for select to authenticated
  using (public.is_household_member(household_id));

-- Atomic consume: increments today's count when under the daily limit.
-- Returns allowed=false (without raising) when the household is at the cap.
create or replace function public.try_consume_photo_import(p_daily_limit integer default 25)
returns table (
  allowed boolean,
  used integer,
  daily_limit integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid := public.current_household_id();
  today date := (timezone('utc', now()))::date;
  current_count integer := 0;
  next_count integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if hid is null then
    raise exception 'No household';
  end if;

  if p_daily_limit is null or p_daily_limit < 1 then
    p_daily_limit := 25;
  end if;

  -- Ensure a row exists so FOR UPDATE can serialize concurrent imports.
  insert into public.photo_import_usage (household_id, day, count)
  values (hid, today, 0)
  on conflict (household_id, day) do nothing;

  select u.count into current_count
  from public.photo_import_usage u
  where u.household_id = hid and u.day = today
  for update;

  if current_count is null then
    current_count := 0;
  end if;

  if current_count >= p_daily_limit then
    return query select false, current_count, p_daily_limit;
    return;
  end if;

  next_count := current_count + 1;

  update public.photo_import_usage
  set count = next_count
  where household_id = hid and day = today;

  return query select true, next_count, p_daily_limit;
end;
$$;

revoke all on function public.try_consume_photo_import(integer) from public;
grant execute on function public.try_consume_photo_import(integer) to authenticated;

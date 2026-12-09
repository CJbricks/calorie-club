-- Calorie Club — combined Supabase setup (idempotent)
-- Paste this once into the Supabase SQL Editor and Run.
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS.
-- Covers: household sharing + recipe source_name + oven temp + book/page
-- + photo import usage.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our kitchen',
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create unique index if not exists household_members_one_home_per_user
  on public.household_members (user_id);

create table if not exists public.recipes (
  id text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null default '',
  categories jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  source_url text not null default '',
  source_name text not null default '',
  book text not null default '',
  page text not null default '',
  servings numeric,
  prep_minutes integer not null default 0,
  cook_minutes integer not null default 0,
  oven_temp text not null default '',
  oven_temp_unit text not null default 'F' check (oven_temp_unit in ('F', 'C')),
  calories_per_serving text not null default '',
  photo_data_url text not null default '',
  prep_notes text not null default '',
  ingredients jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  is_favorite boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Additive columns for projects that ran an older recipes CREATE TABLE.
alter table public.recipes
  add column if not exists source_name text not null default '';

alter table public.recipes
  add column if not exists oven_temp text not null default '';

alter table public.recipes
  add column if not exists oven_temp_unit text not null default 'F';

alter table public.recipes
  add column if not exists book text not null default '';

alter table public.recipes
  add column if not exists page text not null default '';

alter table public.recipes
  add column if not exists is_sample boolean not null default false;

-- Mark known starter recipe ids so Reset never deletes user recipes by mistake.
update public.recipes
set is_sample = true
where id in (
  'sample-sheet-pan-chicken',
  'sample-overnight-oats',
  'sample-taco-salad',
  'sample-skillet-brownies'
);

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

create index if not exists recipes_household_id_idx on public.recipes (household_id);

create table if not exists public.photo_import_usage (
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (household_id, day)
);

create index if not exists photo_import_usage_day_idx
  on public.photo_import_usage (day);

create table if not exists public.meal_entries (
  id text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  recipe_id text not null,
  date text not null,
  meal_slot text not null default 'dinner',
  servings numeric,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists meal_entries_household_id_idx on public.meal_entries (household_id);
create index if not exists meal_entries_household_date_idx on public.meal_entries (household_id, date);

create table if not exists public.eaten_log (
  id text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  recipe_id text not null,
  date text not null,
  meal_slot text not null default 'dinner',
  source text not null default 'manual',
  created_at timestamptz not null default now()
);

create index if not exists eaten_log_household_id_idx on public.eaten_log (household_id);

create table if not exists public.shopping_state (
  household_id uuid primary key references public.households (id) on delete cascade,
  checked_keys jsonb not null default '[]'::jsonb,
  manual_items jsonb not null default '[]'::jsonb,
  section_overrides jsonb not null default '{}'::jsonb,
  range_start text not null default '',
  range_end text not null default '',
  saved_lists jsonb not null default '[]'::jsonb,
  suppress_plan_items boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_household_member(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members m
    where m.household_id = target
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.household_id
  from public.household_members m
  where m.user_id = auth.uid()
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.recipes enable row level security;
alter table public.meal_entries enable row level security;
alter table public.eaten_log enable row level security;
alter table public.shopping_state enable row level security;
alter table public.photo_import_usage enable row level security;

-- Households: creators or members can read; authenticated users can create; owners update
drop policy if exists households_select on public.households;
create policy households_select on public.households
  for select to authenticated
  using (created_by = auth.uid() or public.is_household_member(id));

drop policy if exists households_insert on public.households;
create policy households_insert on public.households
  for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists households_update on public.households;
create policy households_update on public.households
  for update to authenticated
  using (
    exists (
      select 1 from public.household_members m
      where m.household_id = id and m.user_id = auth.uid() and m.role = 'owner'
    )
  );

-- Members: see your household; insert yourself (join / create); leave yourself
drop policy if exists household_members_select on public.household_members;
create policy household_members_select on public.household_members
  for select to authenticated
  using (public.is_household_member(household_id));

drop policy if exists household_members_insert on public.household_members;
create policy household_members_insert on public.household_members
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists household_members_delete on public.household_members;
create policy household_members_delete on public.household_members
  for delete to authenticated
  using (user_id = auth.uid());

-- Shared data tables: full access inside your household
drop policy if exists recipes_all on public.recipes;
create policy recipes_all on public.recipes
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists meal_entries_all on public.meal_entries;
create policy meal_entries_all on public.meal_entries
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists eaten_log_all on public.eaten_log;
create policy eaten_log_all on public.eaten_log
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists shopping_state_all on public.shopping_state;
create policy shopping_state_all on public.shopping_state
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists photo_import_usage_select on public.photo_import_usage;
create policy photo_import_usage_select on public.photo_import_usage
  for select to authenticated
  using (public.is_household_member(household_id));

-- Invite lookup without exposing every household row.
create or replace function public.find_household_by_invite(code text)
returns table (
  id uuid,
  name text,
  invite_code text
)
language sql
stable
security definer
set search_path = public
as $$
  select h.id, h.name, h.invite_code
  from public.households h
  where upper(h.invite_code) = upper(trim(code))
  limit 1;
$$;

revoke all on function public.find_household_by_invite(text) from public;
revoke execute on function public.find_household_by_invite(text) from anon;
grant execute on function public.find_household_by_invite(text) to authenticated;

-- Atomic create: return existing membership household, reclaim orphan created_by
-- rows, or insert household + owner membership under a per-user advisory lock.
create or replace function public.create_household(p_name text default 'Our kitchen')
returns table (
  id uuid,
  name text,
  invite_code text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  display text;
  existing_id uuid;
  new_id uuid;
  code text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  suffix text;
  i int;
  attempt int;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  select m.household_id into existing_id
  from public.household_members m
  where m.user_id = uid
  limit 1;

  if existing_id is not null then
    return query
      select h.id, h.name, h.invite_code, h.created_at
      from public.households h
      where h.id = existing_id;
    return;
  end if;

  select h.id into existing_id
  from public.households h
  where h.created_by = uid
  order by h.created_at asc
  limit 1;

  select u.email into user_email
  from auth.users u
  where u.id = uid;

  display := coalesce(nullif(split_part(coalesce(user_email, ''), '@', 1), ''), 'Family');

  if existing_id is not null then
    insert into public.household_members (
      household_id, user_id, email, display_name, role
    )
    values (
      existing_id,
      uid,
      coalesce(user_email, ''),
      display,
      'owner'
    )
    on conflict do nothing;

    return query
      select h.id, h.name, h.invite_code, h.created_at
      from public.households h
      where h.id = existing_id;
    return;
  end if;

  for attempt in 1..8 loop
    suffix := '';
    for i in 1..4 loop
      suffix := suffix || substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % length(alphabet)), 1);
    end loop;
    code := 'KITCHEN-' || suffix;

    begin
      insert into public.households (name, invite_code, created_by)
      values (
        coalesce(nullif(trim(p_name), ''), 'Our kitchen'),
        code,
        uid
      )
      returning households.id into new_id;
      exit;
    exception
      when unique_violation then
        if attempt = 8 then
          raise;
        end if;
    end;
  end loop;

  insert into public.household_members (
    household_id, user_id, email, display_name, role
  )
  values (
    new_id,
    uid,
    coalesce(user_email, ''),
    display,
    'owner'
  );

  return query
    select h.id, h.name, h.invite_code, h.created_at
    from public.households h
    where h.id = new_id;
end;
$$;

revoke all on function public.create_household(text) from public;
grant execute on function public.create_household(text) to authenticated;

-- Daily photo-import cap (default 25 / household / UTC day).
-- check_photo_import_quota is read-only; try_consume_photo_import increments
-- after a successful vision read so failures do not burn a slot.
create or replace function public.check_photo_import_quota(p_daily_limit integer default 25)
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

  select u.count into current_count
  from public.photo_import_usage u
  where u.household_id = hid and u.day = today;

  if current_count is null then
    current_count := 0;
  end if;

  if current_count >= p_daily_limit then
    return query select false, current_count, p_daily_limit;
    return;
  end if;

  return query select true, current_count, p_daily_limit;
end;
$$;

revoke all on function public.check_photo_import_quota(integer) from public;
grant execute on function public.check_photo_import_quota(integer) to authenticated;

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

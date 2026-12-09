-- Atomic household create + owner membership (idempotent under concurrency).
-- Also mirrors live DB: households_select allows creators to read their rows
-- even before membership exists (or for orphaned race leftovers).
-- Apply this in the Supabase SQL editor on existing projects.
-- Fresh installs: prefer supabase/setup_all.sql (already includes these changes).

-- ---------------------------------------------------------------------------
-- Policy: creators can always select their household rows
-- ---------------------------------------------------------------------------

drop policy if exists households_select on public.households;
create policy households_select on public.households
  for select to authenticated
  using (created_by = auth.uid() or public.is_household_member(id));

-- ---------------------------------------------------------------------------
-- RPC: create_household(name)
-- - Returns existing household if the caller is already a member
-- - Else reclaims the oldest household this user created (orphan cleanup)
-- - Else inserts household + owner membership in one transaction
-- - Uses a per-user advisory lock so concurrent calls cannot create duplicates
-- ---------------------------------------------------------------------------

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

  -- Serialize concurrent ensure/create for this user within one transaction.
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

  -- Reclaim an orphaned household this user already created (race leftovers).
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

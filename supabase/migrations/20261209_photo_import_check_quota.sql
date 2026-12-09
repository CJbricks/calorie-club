-- Additive: read-only photo-import quota check so /api/recipes/from-photo
-- can reject over-cap households before calling the vision model, and only
-- call try_consume_photo_import after a successful read.
--
-- Apply in Supabase SQL editor after 20261209_recipe_book_page_photo_import.sql.
-- Do not assume this has been applied to live yet.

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

-- Invite lookup must be signed-in only.
-- Supabase grants EXECUTE on new functions to PUBLIC by default, and the
-- `anon` role inherits that. `revoke ... from public` alone does not remove
-- execute from `anon`. Revoke anon explicitly so invite codes cannot be
-- probed without a session.
revoke execute on function public.find_household_by_invite(text) from anon;
grant execute on function public.find_household_by_invite(text) to authenticated;

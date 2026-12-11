-- =====================================================================
-- HIGHKEY part 2: account deletion, two-way blocking, safer messages
-- Paste into Supabase (project "snag") -> SQL Editor -> New query -> Run.
-- Safe to run more than once. Run it BEFORE the app goes to App Review.
-- =====================================================================

-- 1. Delete my account (Apple requires this to be possible inside the app).
--    Removes the login, which also removes the profile, likes, roses, matches, messages and blocks.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth, storage as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from storage.objects where bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 2. People can see who has blocked them (so the app can hide them both ways).
drop policy if exists "blocks read" on blocks;
create policy "blocks read" on blocks for select to authenticated
  using (blocker = auth.uid() or blocked = auth.uid());

-- 3. No messages once either person has blocked the other.
drop policy if exists "messages insert" on messages;
create policy "messages insert" on messages for insert to authenticated with check (
  sender = auth.uid()
  and exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b))
  and not exists (
    select 1 from matches m join blocks b
      on (b.blocker = m.user_a and b.blocked = m.user_b) or (b.blocker = m.user_b and b.blocked = m.user_a)
    where m.id = match_id));

-- 4. Make sure the app can use everything (same grants as before, harmless to repeat).
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

select 'Highkey extras ready' as result;

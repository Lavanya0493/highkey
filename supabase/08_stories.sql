-- =====================================================================
-- HIGHKEY part 8: stories (a photo with a caption, gone after 24 hours). Only your matches see them.
-- Run AFTER 07_verification_admin.sql. Supabase (project "snag") → SQL Editor → Run. Safe to run twice.
-- =====================================================================

create table if not exists public.stories (
  id         bigserial primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  media_path text not null,
  caption    text check (char_length(caption) <= 150),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists stories_user_live on public.stories (user_id, expires_at);
alter table public.stories enable row level security;

create or replace function public.is_matched(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where user_a = least(a, b) and user_b = greatest(a, b));
$$;
grant execute on function public.is_matched(uuid, uuid) to authenticated;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

create or replace function public.my_live_stories()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from stories where user_id = auth.uid() and expires_at > now();
$$;

-- Post your own (up to 10 live at a time), delete your own
drop policy if exists "stories post own" on public.stories;
create policy "stories post own" on public.stories for insert to authenticated
  with check (user_id = auth.uid() and media_path like auth.uid()::text || '/%'
              and expires_at <= now() + interval '24 hours 1 minute' and public.my_live_stories() < 10);
drop policy if exists "stories delete own" on public.stories;
create policy "stories delete own" on public.stories for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Watch: your own, or a match's live story (not if either of you blocked the other, or they are banned)
drop policy if exists "stories watch" on public.stories;
create policy "stories watch" on public.stories for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or (
    expires_at > now() and public.is_matched(auth.uid(), user_id)
    and not public.is_blocked_between(auth.uid(), user_id)
    and not exists (select 1 from profiles p where p.id = user_id and p.is_banned)));

-- Who has a story right now: you first, then your matches (newest first)
create or replace function public.story_rings()
returns table (user_id uuid, stories int, latest timestamptz, is_me boolean)
language sql stable security definer set search_path = public as $$
  with live as (
    select s.user_id, count(*)::int n, max(s.created_at) latest from stories s
    where s.expires_at > now() group by s.user_id
  )
  select live.user_id, live.n, live.latest, live.user_id = auth.uid()
  from live join profiles p on p.id = live.user_id
  where live.user_id = auth.uid() or (
    not p.is_banned and public.is_matched(auth.uid(), live.user_id)
    and not public.is_blocked_between(auth.uid(), live.user_id))
  order by (live.user_id = auth.uid()) desc, live.latest desc
  limit 100;
$$;
grant execute on function public.story_rings() to authenticated;

-- Story photos: private bucket, a folder per person; only people who can see the story can load the file
insert into storage.buckets (id, name, public) values ('stories', 'stories', false) on conflict (id) do nothing;
drop policy if exists "stories media upload own" on storage.objects;
create policy "stories media upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'stories' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "stories media delete own" on storage.objects;
create policy "stories media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'stories' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "stories media view" on storage.objects;
create policy "stories media view" on storage.objects for select to authenticated
  using (bucket_id = 'stories' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.is_admin() or (
      public.is_matched(auth.uid(), ((storage.foldername(name))[1])::uuid)
      and not public.is_blocked_between(auth.uid(), ((storage.foldername(name))[1])::uuid))));

-- Tidy up old rows
delete from public.stories where expires_at < now() - interval '7 days';

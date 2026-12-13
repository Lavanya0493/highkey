-- HIGHKEY resubmission: parts 5, 6, 7 and 8 in one go, then makes Lavanya the admin.
-- Supabase (project "snag") → SQL Editor → paste all of this → Run.

-- ===== 05_events_posting =====
-- =====================================================================
-- HIGHKEY part 5: people can post events, Ticketmaster concerts, reporting events
-- Paste into Supabase (project "snag") -> SQL Editor -> New query -> Run.
-- Safe to run more than once.
-- =====================================================================

-- 1. New details on each event
alter table events add column if not exists created_by uuid references auth.users on delete cascade;
alter table events add column if not exists source text not null default 'highkey';   -- 'highkey' or 'ticketmaster'
alter table events add column if not exists external_id text;                         -- Ticketmaster's own id
alter table events add column if not exists url text;                                 -- tickets / more info link
alter table events add column if not exists details text;
alter table events add column if not exists hidden boolean not null default false;    -- hidden after reports
create unique index if not exists events_source_external on events (source, external_id);

-- 2. Who can see and post
drop policy if exists "events read" on events;
create policy "events read" on events for select to authenticated using (not hidden or created_by = auth.uid());

drop policy if exists "events insert" on events;
create policy "events insert" on events for insert to authenticated with check (
  created_by = auth.uid()
  and source = 'highkey' and external_id is null and hidden = false
  and char_length(title) between 3 and 80
  and starts_at > now() - interval '1 hour' and starts_at < now() + interval '60 days');

drop policy if exists "events delete" on events;
create policy "events delete" on events for delete to authenticated using (created_by = auth.uid());

-- 3. No more than 5 new events per person per day (stops spam)
create or replace function event_post_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null and
     (select count(*) from events where created_by = new.created_by and created_at > now() - interval '1 day') >= 5 then
    raise exception 'You can post up to 5 events a day.';
  end if;
  return new;
end $$;
drop trigger if exists before_event_post on events;
create trigger before_event_post before insert on events for each row execute function event_post_limit();

-- 4. Reporting an event. Three different reports hide it until you check it.
create table if not exists event_reports (
  reporter uuid references auth.users on delete cascade,
  event_id bigint references events on delete cascade,
  reason text,
  created_at timestamptz default now(),
  primary key (reporter, event_id)
);
alter table event_reports enable row level security;
drop policy if exists "event reports insert" on event_reports;
create policy "event reports insert" on event_reports for insert to authenticated with check (reporter = auth.uid());

create or replace function event_report_hide() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from event_reports where event_id = new.event_id) >= 3 then
    update events set hidden = true where id = new.event_id;
  end if;
  return new;
end $$;
drop trigger if exists after_event_report on event_reports;
create trigger after_event_report after insert on event_reports for each row execute function event_report_hide();

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

select 'Event posting ready' as result;

-- ===== 06_premium =====
-- =====================================================================
-- HIGHKEY part 6: Premium
-- Paste into Supabase (project "snag") → SQL Editor → New query → Run.
-- Safe to run more than once.
--
-- Premium perks (keep in step with src/app/premium.tsx):
--   1. See who likes you (free members only see how many)
--   2. 3 roses a week (free members get 1)
-- profiles.premium_until is set ONLY by the RevenueCat webhook
-- (supabase/functions/revenuecat-webhook). People cannot set it themselves.
-- =====================================================================

alter table public.profiles add column if not exists premium_until timestamptz;

-- People can edit their own profile, but never their own premium_until.
create or replace function public.protect_premium()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.premium_until := null;
    else new.premium_until := old.premium_until;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_premium on public.profiles;
create trigger protect_premium before insert or update on public.profiles
  for each row execute function public.protect_premium();

create or replace function public.is_premium(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select premium_until > now() from profiles where id = uid), false);
$$;
grant execute on function public.is_premium(uuid) to authenticated;

-- Roses: 1 a week for free members, 3 a week for Premium.
create or replace function public.rose_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare used int; allowed int;
begin
  allowed := case when public.is_premium(new.from_user) then 3 else 1 end;
  select count(*) into used from roses where from_user = new.from_user and created_at > now() - interval '7 days';
  if used >= allowed then
    raise exception 'ROSE_LIMIT: You have used your % this week', case when allowed = 1 then 'rose' else allowed || ' roses' end;
  end if;
  return new;
end $$;

-- "Likes you": people who said hi to me that I have not answered or blocked.
-- Everyone gets the count. Only Premium gets who they are.
create or replace function public.likes_received()
returns table (id uuid, liked_at timestamptz, total int)
language sql stable security definer set search_path = public as $$
  with pending as (
    select l.from_user, l.created_at from likes l
    where l.to_user = auth.uid()
      and not exists (select 1 from likes x where x.from_user = auth.uid() and x.to_user = l.from_user)
      and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = l.from_user)
                                              or (b.blocker = l.from_user and b.blocked = auth.uid()))
  ), n as (select count(*)::int c from pending)
  select case when public.is_premium() then pending.from_user end, pending.created_at, n.c
  from pending, n
  order by pending.created_at desc
  limit 100;
$$;
grant execute on function public.likes_received() to authenticated;

-- A log of everything RevenueCat sends (server only, nobody can read it from the app)
create table if not exists public.subscription_events (
  id         bigserial primary key,
  user_id    uuid,
  event_type text,
  product_id text,
  expires_at timestamptz,
  raw        jsonb,
  created_at timestamptz not null default now()
);
alter table public.subscription_events enable row level security;

-- ===== 07_verification_admin =====
-- =====================================================================
-- HIGHKEY part 7: selfie verification (stops fake accounts) and a safety admin screen
-- Run AFTER 06_premium.sql. Paste into Supabase (project "snag") → SQL Editor → Run.
-- Safe to run more than once.
--
-- After running it, make yourself the admin (change the email if needed):
--   update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'lavanya.thavaraja@gmail.com');
-- =====================================================================

alter table public.profiles add column if not exists verified  boolean not null default false;
alter table public.profiles add column if not exists is_admin  boolean not null default false;
alter table public.profiles add column if not exists is_banned boolean not null default false;

-- People can edit their own profile, but never these columns.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.premium_until := null; new.verified := false; new.is_admin := false; new.is_banned := false;
    elsif not coalesce((select is_admin from profiles where id = auth.uid()), false) then
      new.premium_until := old.premium_until; new.verified := old.verified;
      new.is_admin := old.is_admin; new.is_banned := old.is_banned;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_premium on public.profiles;
drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before insert or update on public.profiles
  for each row execute function public.protect_profile_columns();

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = uid), false);
$$;
grant execute on function public.is_admin(uuid) to authenticated;

-- Banned people disappear for everyone else
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (not is_banned or id = auth.uid() or public.is_admin());

-- ---------- SELFIE VERIFICATION ----------
create table if not exists public.verifications (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  selfie_path text not null,
  pose        text not null,
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.verifications enable row level security;
drop policy if exists "verifications submit own" on public.verifications;
create policy "verifications submit own" on public.verifications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "verifications read own or admin" on public.verifications;
create policy "verifications read own or admin" on public.verifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Selfies are private: only the person and the admin can see them
insert into storage.buckets (id, name, public) values ('verifications', 'verifications', false)
on conflict (id) do nothing;
drop policy if exists "verifications upload own" on storage.objects;
create policy "verifications upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'verifications' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "verifications view own or admin" on storage.objects;
create policy "verifications view own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'verifications' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));

create or replace function public.admin_review_verification(vid bigint, approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update verifications set status = case when approve then 'approved' else 'rejected' end, reviewed_at = now()
   where id = vid returning user_id into u;
  if approve and u is not null then update profiles set verified = true where id = u; end if;
end $$;
grant execute on function public.admin_review_verification(bigint, boolean) to authenticated;

-- ---------- REPORTS ----------
alter table public.reports add column if not exists status text not null default 'open';

create or replace function public.admin_open_reports()
returns table (id bigint, reason text, created_at timestamptz, reported uuid, reported_name text,
               reported_photo text, reporter_name text, times_reported int)
language sql stable security definer set search_path = public as $$
  select r.id, r.reason, r.created_at, r.reported, p.name, p.photos[1], q.name,
         (select count(*)::int from reports r2 where r2.reported = r.reported)
  from reports r join profiles p on p.id = r.reported join profiles q on q.id = r.reporter
  where public.is_admin() and r.status = 'open'
  order by r.created_at;
$$;
grant execute on function public.admin_open_reports() to authenticated;

create or replace function public.admin_resolve_report(rid bigint, ban boolean)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update reports set status = case when ban then 'banned' else 'dismissed' end where id = rid returning reported into u;
  if ban and u is not null then
    update profiles set is_banned = true where id = u;
    delete from matches where u in (user_a, user_b);
  end if;
end $$;
grant execute on function public.admin_resolve_report(bigint, boolean) to authenticated;

-- ===== 08_stories =====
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

update public.profiles set is_admin = true where id = (select id from auth.users where email = 'lavanya.thavaraja@gmail.com');

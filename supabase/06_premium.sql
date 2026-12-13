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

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

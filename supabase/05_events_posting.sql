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

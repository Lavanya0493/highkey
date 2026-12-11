-- HIGHKEY (Snag database) part 1. Already run on the Supabase project called "snag". Do not run again.

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 60),
  age int not null check (age >= 18),
  suburb text,
  uni text,
  bio text check (length(bio) <= 300),
  interests text[] default '{}',
  created_at timestamptz default now()
);

create table if not exists events (
  id bigint generated always as identity primary key,
  title text not null,
  category text,
  venue text,
  suburb text,
  lat double precision,
  lng double precision,
  starts_at timestamptz not null,
  price text default 'Free',
  uni text,
  created_at timestamptz default now()
);

create table if not exists rsvps (
  user_id uuid references auth.users on delete cascade,
  event_id bigint references events on delete cascade,
  primary key (user_id, event_id)
);

create table if not exists likes (
  from_user uuid references auth.users on delete cascade,
  to_user uuid references auth.users on delete cascade,
  created_at timestamptz default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);

create table if not exists matches (
  id bigint generated always as identity primary key,
  user_a uuid references auth.users on delete cascade,
  user_b uuid references auth.users on delete cascade,
  created_at timestamptz default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

create table if not exists messages (
  id bigint generated always as identity primary key,
  match_id bigint references matches on delete cascade,
  sender uuid references auth.users on delete cascade,
  body text not null check (length(body) <= 1000),
  created_at timestamptz default now()
);

create table if not exists blocks (
  blocker uuid references auth.users on delete cascade,
  blocked uuid references auth.users on delete cascade,
  primary key (blocker, blocked)
);

create table if not exists reports (
  id bigint generated always as identity primary key,
  reporter uuid references auth.users on delete cascade,
  reported uuid references auth.users on delete cascade,
  reason text,
  created_at timestamptz default now()
);

-- A match is created automatically when two people like each other.
create or replace function create_match() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from likes where from_user = new.to_user and to_user = new.from_user) then
    insert into matches (user_a, user_b)
    values (
      case when new.from_user < new.to_user then new.from_user else new.to_user end,
      case when new.from_user < new.to_user then new.to_user else new.from_user end
    ) on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_like on likes;
create trigger on_like after insert on likes for each row execute function create_match();

-- Row level security: people can only see and change what they should.
alter table profiles enable row level security;
alter table events   enable row level security;
alter table rsvps    enable row level security;
alter table likes    enable row level security;
alter table matches  enable row level security;
alter table messages enable row level security;
alter table blocks   enable row level security;
alter table reports  enable row level security;

create policy "profiles read"   on profiles for select to authenticated using (true);
create policy "profiles insert" on profiles for insert to authenticated with check (auth.uid() = id);
create policy "profiles update" on profiles for update to authenticated using (auth.uid() = id);

create policy "events read" on events for select to authenticated using (true);

create policy "rsvps read"   on rsvps for select to authenticated using (true);
create policy "rsvps insert" on rsvps for insert to authenticated with check (user_id = auth.uid());
create policy "rsvps delete" on rsvps for delete to authenticated using (user_id = auth.uid());

create policy "likes read own" on likes for select to authenticated using (from_user = auth.uid());
create policy "likes insert"   on likes for insert to authenticated with check (from_user = auth.uid());

create policy "matches read" on matches for select to authenticated using (auth.uid() in (user_a, user_b));

create policy "messages read" on messages for select to authenticated using (
  exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));
create policy "messages insert" on messages for insert to authenticated with check (
  sender = auth.uid() and exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));

create policy "blocks read"   on blocks for select to authenticated using (blocker = auth.uid());
create policy "blocks insert" on blocks for insert to authenticated with check (blocker = auth.uid());
create policy "blocks delete" on blocks for delete to authenticated using (blocker = auth.uid());

create policy "reports insert" on reports for insert to authenticated with check (reporter = auth.uid());

-- Sample events (replace with real ones later). Times are Melbourne time.
insert into events (title, category, venue, suburb, lat, lng, starts_at, price, uni) values
('Trivia night with new people','Social','Corner Hotel Bar','Brunswick',-37.7667,144.9600, ((current_date + 2) + time '19:00') at time zone 'Australia/Melbourne','Free',null),
('Sunday market walk and coffee','Outdoors','Queen Victoria Market','Melbourne CBD',-37.8136,144.9631, ((current_date + 3) + time '10:00') at time zone 'Australia/Melbourne','Free',null),
('Sunset rooftop drinks','Drinks','Rooftop bar, Swan Street','Richmond',-37.8183,144.9984, ((current_date + 4) + time '17:30') at time zone 'Australia/Melbourne','$15',null),
('Dumpling making class','Food','Community kitchen','Footscray',-37.8000,144.8995, ((current_date + 5) + time '18:30') at time zone 'Australia/Melbourne','$45',null),
('Orientation mixer','University','Student Union lawn','Carlton',-37.8000,144.9667, ((current_date + 1) + time '16:00') at time zone 'Australia/Melbourne','Free','University of Melbourne'),
('Board games night','University','Campus Centre','Clayton',-37.9250,145.1200, ((current_date + 2) + time '18:00') at time zone 'Australia/Melbourne','Free','Monash University'),
('Coffee and careers chat','University','Building 80 foyer','Melbourne CBD',-37.8136,144.9631, ((current_date + 3) + time '11:00') at time zone 'Australia/Melbourne','Free','RMIT University'),
('Park run club (all paces)','Outdoors','Edwards Lake','Reservoir',-37.7156,145.0070, ((current_date + 4) + time '08:00') at time zone 'Australia/Melbourne','Free',null),
('Pottery workshop for beginners','Creative','Studio on Sydney Road','Brunswick',-37.7667,144.9600, ((current_date + 6) + time '14:00') at time zone 'Australia/Melbourne','$60',null),
('Open mic comedy night','Social','The Preston Hotel','Preston',-37.7400,145.0000, ((current_date + 5) + time '20:00') at time zone 'Australia/Melbourne','$10',null);


-- ================= PART 2: richer profiles, roses, photos, video, voice notes =================
alter table profiles add column if not exists job text;
alter table profiles add column if not exists height_cm int check (height_cm is null or height_cm between 120 and 230);
alter table profiles add column if not exists looking_for text;
alter table profiles add column if not exists drinks text;
alter table profiles add column if not exists smokes text;
alter table profiles add column if not exists languages text;
alter table profiles add column if not exists prompts jsonb default '[]'::jsonb;
alter table profiles add column if not exists photos text[] default '{}';
alter table profiles add column if not exists video text;
alter table profiles add column if not exists voice text;

-- Roses: one a week. A rose also counts as a like, and the other person can see it.
create table if not exists roses (
  from_user uuid references auth.users on delete cascade,
  to_user uuid references auth.users on delete cascade,
  note text check (length(note) <= 200),
  created_at timestamptz default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
alter table roses enable row level security;
create policy "roses read" on roses for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());
create policy "roses insert" on roses for insert to authenticated with check (from_user = auth.uid());

create or replace function rose_rules() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from roses where from_user = new.from_user and created_at > now() - interval '7 days') then
    raise exception 'one rose a week';
  end if;
  return new;
end $$;
drop trigger if exists before_rose on roses;
create trigger before_rose before insert on roses for each row execute function rose_rules();

create or replace function rose_is_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into likes (from_user, to_user) values (new.from_user, new.to_user) on conflict do nothing;
  return new;
end $$;
drop trigger if exists after_rose on roses;
create trigger after_rose after insert on roses for each row execute function rose_is_like();

-- Storage for photos, videos and voice notes. Each person can only write inside their own folder.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 31457280) on conflict (id) do nothing;

create policy "media read" on storage.objects for select using (bucket_id = 'media');
create policy "media insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media update own" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

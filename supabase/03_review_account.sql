-- =====================================================================
-- HIGHKEY: set up the Apple App Review account and some demo people, so the
-- reviewer sees a lively app (events, people to discover, a match, a chat).
--
-- BEFORE running this: Supabase -> Authentication -> Users -> Add user -> Create new user
--   Email:    tamilvibe.support+highkeyreview@gmail.com
--   Password: choose a numbers-only password (you type it in the review notes)
--   tick "Auto Confirm User"
-- Then paste this whole file into SQL Editor and Run. Safe to run twice.
-- The demo people use emails ending in @test.highkey. Remove them with 04_remove_test_profiles.sql.
-- =====================================================================
do $$
declare
  me uuid;
  t record;
  uid uuid;
  maya uuid;
  e record;
begin
  select id into me from auth.users where email = 'tamilvibe.support+highkeyreview@gmail.com';
  if me is null then raise exception 'Create the review user first (see the top of this file)'; end if;

  -- Fresh sample events, but only if there are fewer than 6 coming up
  if (select count(*) from public.events where starts_at > now()) < 6 then
    insert into public.events (title, category, venue, suburb, lat, lng, starts_at, price, uni) values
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
  end if;

  -- The reviewer's own profile
  insert into public.profiles (id, name, age, suburb, uni, bio, interests, job, looking_for, languages, prompts, photos)
  values (me, 'Apple', 30, 'Reservoir', null, 'App Review account.', '{testing,coffee}', 'App Reviewer', 'Friends first', 'English',
          '[{"q":"A perfect Sunday is...","a":"Testing apps, then a long brunch."}]'::jsonb,
          array['https://api.dicebear.com/9.x/notionists/png?size=600&backgroundColor=b6e3f4&seed=Reviewer'])
  on conflict (id) do nothing;

  -- Demo people
  for t in select * from (values
    ('Maya',  29, 'Brunswick',     null,                      'Primary school teacher', 168, 'Something serious', 'Sometimes', 'No', 'English, Tamil', 'Looking for someone kind and a little silly.', '{Trivia,Cooking,Hiking}', 'A perfect Sunday is...', 'Market, coffee, then a long walk.'),
    ('Dan',   34, 'Footscray',     null,                      'Electrician',            182, 'Friends first',     'Yes',       'No', 'English',         'Happy to meet over a coffee or a walk.', '{Football,Dumplings,Live music}', 'My best first date idea...', 'Dumplings, then a wander.'),
    ('Priya', 27, 'Carlton',       'University of Melbourne', 'Law student',            160, 'Not sure yet',      'Sometimes', 'No', 'English, Hindi',   'Final-year student who loves a good board game.', '{Board games,Films,Travel}', 'I geek out about...', 'Old maps and new cafes.'),
    ('Tom',   36, 'Reservoir',     null,                      'Physio',                 185, 'Something serious', 'Sometimes', 'No', 'English',         'Early riser, always up for a park run.', '{Running,Coffee,Cycling}', 'A perfect Sunday is...', 'Park run, then a big breakfast.'),
    ('Aisha', 26, 'Clayton',       'Monash University',       'Design student',         165, 'Friends first',     'No',        'No', 'English, Arabic', 'Friends first, then see what happens.', '{Games,Baking,Anime}', 'I am weirdly good at...', 'Finding the best dessert in any suburb.'),
    ('Chris', 41, 'Richmond',      null,                      'Chef',                   178, 'Something casual',  'Yes',       'Sometimes', 'English, Italian', 'Not a fan of endless messaging. Let us just meet.', '{Wine,Guitar,Markets}', 'The way to win me over...', 'Cook me something, or let me cook for you.')
  ) as v(name, age, suburb, uni, job, height, looking, drinks, smokes, langs, bio, interests, q, a)
  loop
    if exists (select 1 from auth.users where email = lower(t.name) || '@test.highkey') then continue; end if;
    uid := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                            created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            lower(t.name) || '@test.highkey', '', now(), now(), now(),
            '{"provider":"email","providers":["email"]}', '{"test_account":true}', '', '', '', '');
    insert into public.profiles (id, name, age, suburb, uni, bio, interests, job, height_cm, looking_for, drinks, smokes, languages, prompts, photos)
    values (uid, t.name, t.age, t.suburb, t.uni, t.bio, t.interests::text[], t.job, t.height, t.looking, t.drinks, t.smokes, t.langs,
            jsonb_build_array(jsonb_build_object('q', t.q, 'a', t.a)),
            array['https://api.dicebear.com/9.x/notionists/png?size=600&backgroundColor=ffd5dc,ffdfbf,c0aede&seed=' || t.name,
                  'https://api.dicebear.com/9.x/notionists/png?size=600&backgroundColor=d1d4f9,b6e3f4&seed=' || t.name || '2']);
  end loop;

  -- Everyone (demo people and the reviewer) is going to a few upcoming events
  for e in select id from public.events where starts_at > now() order by starts_at limit 4 loop
    insert into public.rsvps (user_id, event_id) select u.id, e.id from auth.users u
      where u.email like '%@test.highkey' or u.id = me on conflict do nothing;
  end loop;

  -- Maya already said hi to the reviewer, and the reviewer said hi back: a match with a first message
  select id into maya from auth.users where email = 'maya@test.highkey';
  if maya is not null then
    insert into public.likes (from_user, to_user) values (maya, me) on conflict do nothing;
    insert into public.likes (from_user, to_user) values (me, maya) on conflict do nothing;
    if not exists (select 1 from public.messages m join public.matches x on x.id = m.match_id
                    where x.user_a = least(me, maya) and x.user_b = greatest(me, maya)) then
      insert into public.messages (match_id, sender, body)
      select id, maya, 'Hi! Are you going to trivia night this week?'
        from public.matches where user_a = least(me, maya) and user_b = greatest(me, maya);
    end if;
  end if;
end $$;

select 'Review account ready' as result,
       (select count(*) from public.profiles) as profiles,
       (select count(*) from public.events where starts_at > now()) as upcoming_events;

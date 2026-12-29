-- Primal Roots: membership + library setup. Paste into Supabase > SQL Editor > Run. Safe to run more than once.

-- 1) Memberships: one row per paying email. Only the Stripe webhook (service role) writes here.
create table if not exists public.memberships (
  email text primary key,
  status text not null default 'inactive',          -- active, trialing, past_due, canceled, inactive
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.memberships enable row level security;
drop policy if exists "read own membership" on public.memberships;
create policy "read own membership" on public.memberships for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email')
         or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'));

-- 2) Who can see the library: the coach, active in-person clients, and paying members.
create or replace function public.has_access() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'coach')
      or exists (select 1 from clients where profile_id = auth.uid() and status = 'Active')
      or exists (select 1 from memberships
                 where lower(email) = lower(auth.jwt() ->> 'email')
                   and status in ('active', 'trialing', 'past_due')
                   and (current_period_end is null or current_period_end > now() - interval '3 days'));
$$;
grant execute on function public.has_access() to authenticated;

-- 3) Library: new "focus" column (Chest, Back, Glutes...) and the new sections.
alter table public.exercise_library add column if not exists focus text;
update public.exercise_library set focus = category
  where focus is null and category in ('Chest','Back','Shoulders','Arms','Legs','Carries','Static holds','Rotation','Plyos');
update public.exercise_library set category = case category
    when 'Feet & ankles' then 'Feet & Ankles'
    when 'Legs'          then 'Lower Body'
    when 'Chest'         then 'Upper Body'
    when 'Back'          then 'Upper Body'
    when 'Shoulders'     then 'Upper Body'
    when 'Arms'          then 'Upper Body'
    when 'Core'          then 'Core & Rotation'
    when 'Rotation'      then 'Core & Rotation'
    when 'Static holds'  then 'Core & Rotation'
    when 'Plyos'         then 'Power'
    when 'Carries'       then 'Conditioning'
    when 'Mobility'      then 'Mobility & Elasticity'
    else category end;

-- 4) Library access rules: coach edits, everyone with access reads, nobody else sees it.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'exercise_library' loop
    execute format('drop policy %I on public.exercise_library', r.policyname);
  end loop;
end $$;
alter table public.exercise_library enable row level security;
create policy "coach manages library" on public.exercise_library for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'));
create policy "members read library" on public.exercise_library for select to authenticated
  using (public.has_access());

-- 5) Favorites for members.
do $$ declare t text; begin
  select format_type(atttypid, atttypmod) into t from pg_attribute
   where attrelid = 'public.exercise_library'::regclass and attname = 'id';
  execute format('create table if not exists public.favorites (
    user_id uuid not null references auth.users(id) on delete cascade,
    exercise_id %s not null references public.exercise_library(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, exercise_id))', t);
end $$;
alter table public.favorites enable row level security;
drop policy if exists "own favorites" on public.favorites;
create policy "own favorites" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 6) Delete my account (Apple requires this in the app). Coach account is protected.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from profiles where id = auth.uid() and role = 'coach') then
    raise exception 'The coach account cannot be deleted from the app';
  end if;
  update clients set profile_id = null where profile_id = auth.uid();
  delete from favorites where user_id = auth.uid();
  delete from profiles where id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 7) Deleting a client removes everything tied to them (workouts, check-ins, sessions, payments, notes...).
do $$ declare r record; begin
  for r in
    select c.conname, c.conrelid::regclass as tbl, pg_get_constraintdef(c.oid) as def
    from pg_constraint c
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.confdeltype <> 'c'
      and c.confrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace and relname in ('clients','programs','workouts','exercises'))
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I %s on delete cascade', r.tbl, r.conname,
      regexp_replace(r.def, '\s+ON DELETE (SET NULL|SET DEFAULT|RESTRICT|NO ACTION)', '', 'i'));
  end loop;
end $$;

create or replace function public.delete_client(cid text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'coach') then
    raise exception 'Only the coach can delete clients';
  end if;
  delete from clients where id::text = cid;
end $$;
revoke all on function public.delete_client(text) from public, anon;
grant execute on function public.delete_client(text) to authenticated;

-- 8) Editable sections, draft exercises and "Start here" picks.
create table if not exists public.library_sections (
  name text primary key,
  blurb text,
  sort int not null default 0,
  hidden boolean not null default false
);
alter table public.library_sections enable row level security;
drop policy if exists "coach manages sections" on public.library_sections;
create policy "coach manages sections" on public.library_sections for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'));
drop policy if exists "members read sections" on public.library_sections;
create policy "members read sections" on public.library_sections for select to authenticated using (public.has_access());
insert into public.library_sections (name, blurb, sort) values
  ('Warm-ups & Fascia Flow', 'Wake up the body and get the fascia moving before you train.', 1),
  ('Mobility & Elasticity', 'Range of motion, springiness and joints that last.', 2),
  ('Feet & Ankles', 'Strong, springy feet are the root of everything.', 3),
  ('Vertical Jump', 'Plyos, landings and reactive work to jump higher.', 4),
  ('Speed & Agility', 'Acceleration, footwork and change of direction.', 5),
  ('Power', 'Explosive kettlebell, mace and medicine ball work.', 6),
  ('Upper Body', 'Chest, back, shoulders and arms.', 7),
  ('Lower Body', 'Leg strength and size, for performance and looks.', 8),
  ('Core & Rotation', 'Rotation, anti-rotation and static holds.', 9),
  ('Hand-Eye Coordination', 'Reaction, tracking and catching drills.', 10),
  ('Conditioning', 'Carries, engine work and finishers.', 11)
on conflict (name) do nothing;
alter table public.exercise_library add column if not exists hidden boolean not null default false;
alter table public.exercise_library add column if not exists featured boolean not null default false;
drop policy if exists "members read library" on public.exercise_library;
create policy "members read library" on public.exercise_library for select to authenticated
  using (public.has_access() and not hidden);

-- 9) Three big categories (groups) and exercises in more than one section. Runs its one-time setup only once.
alter table public.library_sections add column if not exists grp text;
alter table public.exercise_library add column if not exists extra_sections text[] not null default '{}';
do $$ begin
  if exists (select 1 from public.library_sections where grp is null) then
    insert into public.library_sections (name, blurb, sort) values
      ('Low Back & Hips', 'Strong, mobile hips and a resilient low back.', 12)
    on conflict (name) do nothing;
    update public.library_sections set grp = case name
        when 'Upper Body' then 'Aesthetics & Hypertrophy'
        when 'Lower Body' then 'Aesthetics & Hypertrophy'
        when 'Core & Rotation' then 'Functional Strength & Power'
        when 'Power' then 'Functional Strength & Power'
        when 'Vertical Jump' then 'Functional Strength & Power'
        when 'Speed & Agility' then 'Functional Strength & Power'
        when 'Hand-Eye Coordination' then 'Functional Strength & Power'
        when 'Conditioning' then 'Functional Strength & Power'
        else 'Mobility & Fascia' end
      where grp is null;
    update public.library_sections set sort = case name
        when 'Upper Body' then 1 when 'Lower Body' then 2
        when 'Core & Rotation' then 3 when 'Power' then 4 when 'Vertical Jump' then 5 when 'Speed & Agility' then 6
        when 'Hand-Eye Coordination' then 7 when 'Conditioning' then 8
        when 'Warm-ups & Fascia Flow' then 9 when 'Mobility & Elasticity' then 10 when 'Low Back & Hips' then 11 when 'Feet & Ankles' then 12
        else sort + 20 end;
    update public.library_sections set blurb = 'Foot strength and the foot-to-glute connection.' where name = 'Feet & Ankles';
    update public.library_sections set blurb = 'Build your chest, back, shoulders and arms.' where name = 'Upper Body';
    update public.library_sections set blurb = 'Build your legs and glutes for size and shape.' where name = 'Lower Body';
    update public.library_sections set blurb = 'Rotational strength and power, and a core that transfers force.' where name = 'Core & Rotation';
  end if;
end $$;

-- 10) Two big categories: strength/power/aesthetics and mobility/fascia.
update public.library_sections set grp = 'Strength, Power & Aesthetics'
  where grp in ('Aesthetics & Hypertrophy', 'Functional Strength & Power');

-- 11) Cover video for each section card.
alter table public.library_sections add column if not exists cover_id text;

-- 12) Learn tab: short articles members can read. The coach edits them in the app.
create table if not exists public.learn_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  blurb text,
  body text,
  video_url text,
  sort int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.learn_articles enable row level security;
drop policy if exists "coach manages learn" on public.learn_articles;
create policy "coach manages learn" on public.learn_articles for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'));
drop policy if exists "members read learn" on public.learn_articles;
create policy "members read learn" on public.learn_articles for select to authenticated
  using (public.has_access() and not hidden);
do $$ begin
  if not exists (select 1 from public.learn_articles) then
    insert into public.learn_articles (sort, title, blurb, body) values
    (1, 'What is fascia, and why it matters', 'The web that connects every muscle, bone and organ in your body.', $b$
Fascia is the connective tissue that wraps and links everything in your body. Picture the thin white layer on a chicken breast, then imagine that running through you from head to toe, around every muscle, bone, nerve and organ. It's one continuous web.

## Why that changes how you train
Your muscles don't work alone. When you move, force travels through this web from one area to the next. Your foot talks to your hip. Your hip talks to your opposite shoulder. That's why a stiff ankle can show up as a tight hip, and why training in long, connected chains feels so different from isolating one muscle at a time.

## What healthy fascia feels like
- Springy and elastic instead of stiff and stuck
- Smooth, easy range of motion
- Strength that carries over into real life and sport

## How we train it
- Move in lots of directions, not just forward and back
- Bounce, swing and flow to build springiness
- Load long lines of the body, not just single muscles
- Stay consistent. Fascia adapts slower than muscle, so think months, not days.
$b$),
    (2, 'The fascial lines in your cues', 'A simple map of the lines we talk about in every exercise.', $b$
The lines come from Thomas Myers' Anatomy Trains, a map of how muscles and fascia connect into long chains. When a cue names a line, it's telling you which chain the move trains.

## Superficial back line
Runs from the bottom of your foot, up your calves and hamstrings, along your spine to your head. Trained by hinges, RDLs and back extensions.

## Superficial front line
Runs from the tops of your feet, up your shins, quads and abs to your neck. Trained by quad work and anything that opens the front of the body.

## Lateral line
Runs down the side of your body, from your ankle to your ear. Trained by side bends, lateral lunges and side planks.

## Spiral line
Wraps around your trunk like a sling. Trained by twists and rotation.

## Functional lines
Cross from one shoulder to the opposite hip, front and back. They fire when you punch, throw, crawl and run.

## Deep front line
Your deep core: from the arch of your foot, up your inner thighs and hip flexors, to your diaphragm. Trained by bracing, breathing, inner-thigh work and front-loaded holds.

## Arm lines
Four lines running down the front and back of your arms. Trained by pushing, pulling and arm circles.
$b$),
    (3, 'The foot-to-glute connection', 'Strong feet lead to strong hips. Here is why.', $b$
Your feet are the first thing to touch the ground in almost everything you do. If they're weak or stiff, everything above them has to work harder to make up for it.

## How it connects
The bottom of your foot links up through your calf and hamstring into your glutes (the superficial back line). When your foot grips and stays stable, especially through the big toe, your glutes can fire the way they're supposed to. When your foot collapses, your knees and low back often pick up the slack.

## Why it matters
- Better balance and landing mechanics
- A stronger, cleaner hip hinge
- More power when you jump, sprint and lift
- Less work dumped onto your knees and low back

## How we train it
- Foot strength work like toe yoga, short-foot holds and barefoot drills
- Heel raises that finish with a glute squeeze
- Single-leg hinges on a slant board, gripping the floor the whole time
$b$),
    (4, 'Hydrating your fascia', 'Why movement and water keep your tissue springy.', $b$
Fascia holds a lot of water. When it's well hydrated it glides and springs back. When it's dehydrated or stuck in one position all day, it can feel stiff and tacky.

## Think of a sponge
A dry sponge is stiff. Squeeze it and let it soak, and it gets soft and springy again. Movement does something similar for your tissue: loading and unloading it helps fluid move through. Researchers are still learning exactly how this works, but moving often clearly helps you feel less stiff.

## What helps
- Drink water steadily through the day, not all at once
- Get electrolytes from real food: salt, fruit, vegetables
- Break up long sitting with a few minutes of flow
- Use bouncing, swinging and rotation in your warm-ups
- Sleep. That's when your body does most of its repair.
$b$),
    (5, 'Elasticity: train to be springy', 'Your fascia stores energy like a rubber band.', $b$
Tendons and fascia can stretch and snap back, storing energy and giving it back to you. It's the same idea as a kangaroo's bounce. It's a big part of why good athletes look effortless.

## Why it matters
- Jump higher and run faster with less effort
- Smoother, more efficient movement
- Tissue that handles load better over time

## How we train it
- Pogos, bounces and low-level hops
- Loose swings and arm circles
- Quick, relaxed rhythms instead of slow, stiff grinding
- Start small and build gradually. Springy tissue is built over weeks and months.
$b$),
    (6, 'Why rotation matters', 'Real life and sport happen in more than one direction.', $b$
Most gym training happens forward and back. But throwing, swinging, running, fighting and even walking all involve rotation. Your spiral and functional lines are built for it.

## What rotation training does
- Builds a core that transfers force from your legs to your arms
- Adds power to punches, throws and swings
- Keeps your spine and hips moving well

## The two sides of it
Rotation: creating the twist, like med ball throws and landmine rotations.
Anti-rotation: resisting the twist, like planks with a reach and Pallof holds.
You want both.
$b$),
    (7, 'How to use the library', 'Build a simple session from the sections.', $b$
You don't need a perfect program to start. Here's a simple way to put a session together.

## A simple session
- Warm up: 2 or 3 moves from Warm-ups & Fascia Flow (5 minutes)
- Feet: 1 move from Feet & Ankles
- Main work: 3 or 4 moves from the strength or power sections
- Finish: 1 or 2 moves from Mobility & Elasticity or Low Back & Hips

## Tips
- Save your favorites so they're one tap away
- Start with the easier version of a move and build up
- Quality over quantity. Smooth and controlled beats heavy and sloppy.
- Listen to your body. Stop any exercise that causes pain, and check with a healthcare provider if you have an injury or condition.
$b$);
  end if;
end $$;

-- 13) Learn article: how foot strength carries over to speed and vert. Added once.
insert into public.learn_articles (sort, title, blurb, body)
select coalesce((select max(sort) from public.learn_articles), 0) + 1,
  'How your feet make you faster and jump higher',
  'Speed and vert start at the ground. Here is why the foundation work matters.',
  $b$
Every sprint, cut and jump starts with your foot pushing into the ground. The faster and harder you can push, and the better your body passes that force up the chain, the faster you run and the higher you jump.

## The foot is the first link
Your foot hits the ground first, so it sets the tone for everything above it. Strong, springy feet push force into the ground and give it back quickly. Weak or stiff feet leak energy before it ever reaches your hips.

## The foot-to-glute connection
Your glutes are your biggest power muscles. When your foot grips and stays stable, especially through the big toe, it links up through the back of your leg into your glute (the superficial back line). That connection lets your glutes fire hard and on time, which means more drive out of every step and every jump.

## Why isos and heel raises carry over
- Holding positions on the ball of your foot teaches your feet, ankles and calves to stay stiff and strong right where you push off
- Iso holds build strength in the exact angles you sprint and jump from
- Heel raises with a glute squeeze train the whole chain, foot to hip, to work as one
- Strong, stable landings let you load up and spring back faster

## Springy, not stiff
Your tendons and fascia store energy like a rubber band and give it back on the next push. Pogos, bounces and quick ground contacts train that spring. It's a big part of why great athletes look effortless.

## How to use it
- Do 1 or 2 moves from Feet & Ankles before your speed or jump work
- Treat isos as part of your athletic training, not just warm-up filler
- Build gradually. Feet and tendons adapt over weeks and months, and that patience pays off in every sprint and jump.
$b$
where not exists (select 1 from public.learn_articles where title = 'How your feet make you faster and jump higher');

-- 14) Goals layout: each exercise lists the goal rows it belongs to ("Move Better::Hips & Low Back"), a level and a family.
alter table public.exercise_library add column if not exists places text[] not null default '{}';
alter table public.exercise_library add column if not exists level text;
alter table public.exercise_library add column if not exists family text;

-- 15) Sets can be a range like "1-3".
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'exercise_library' and column_name = 'default_sets' and data_type <> 'text') then
    alter table public.exercise_library alter column default_sets type text using default_sets::text;
  end if;
end $$;

-- 16) Landings row merged into Plyos & Jumps.
update public.exercise_library
set places = (select coalesce(array_agg(distinct x), '{}') from unnest(array_replace(places, 'Jump Higher::Landings', 'Jump Higher::Plyos & Jumps')) as x)
where 'Jump Higher::Landings' = any(places);

-- 17) Rotational Power renamed to Power.
update public.exercise_library
set places = (select coalesce(array_agg(distinct replace(x, 'Rotational Power::', 'Power::')), '{}') from unnest(places) as x)
where exists (select 1 from unnest(places) x where x like 'Rotational Power::%');
update public.exercise_library set category = 'Power' where category = 'Rotational Power';

-- 18) Apple App Review test account: always has Library access.
insert into public.memberships (email, status) values ('appreview@primalroots.fit', 'active')
on conflict (email) do update set status = 'active', updated_at = now();

-- 19) Cover picture choice per exercise ('1' early, '2' middle, '3' late; empty = automatic).
alter table public.exercise_library add column if not exists thumb text;

-- 20) Power: Rotations and Core rows merged into Core & Rotation.
update public.exercise_library
set places = (select coalesce(array_agg(distinct x), '{}') from unnest(array_replace(array_replace(places, 'Power::Rotations', 'Power::Core & Rotation'), 'Power::Core', 'Power::Core & Rotation')) as x)
where places && array['Power::Rotations', 'Power::Core'];

-- 21) Learn articles rewritten with the science (mechanotransduction, collagen matrix, tensegrity, sensory role), and the library guide updated to the goal rows.
update public.learn_articles set body = $b$
Fascia is the connective tissue that wraps and links everything in your body. It's a three-dimensional collagen matrix: a continuous web running from head to toe, around and through every muscle, bone, nerve and organ.

## What it's made of
Mostly three things: collagen fibers for strength, water, and hyaluronic acid, a slippery gel that lets layers glide over each other. When those three are in balance, your tissue is strong, smooth and springy.

## Tensegrity: how the web holds you up
Your body works less like a stack of blocks and more like a tent. Bones are the poles, and fascia is the tension network that holds them in place and spreads force across the whole structure. This is called tensegrity. It's why force at your foot travels all the way up to your hip and opposite shoulder, and why a stiff ankle can show up as a tight hip.

## Your biggest sensory organ
Fascia is packed with nerve endings. Some researchers estimate it has around six times more sensory receptors than your muscles, which makes it one of the richest sensory organs in your body. It's a big part of proprioception: your sense of where your body is and how it's moving. Better fascia means better balance, coordination and control.

## Fascia molds to how you load it
Your cells feel mechanical tension and respond to it. This is called mechanotransduction. Cells in your fascia called fibroblasts (and myofibroblasts, which can even contract a little) sense the pull and pressure from training, then lay down and reorganize collagen to match. Proper mechanical stimulation molds fascia to be strong and springy. Sitting still all day molds it too, just stiff and stuck.

## How we train it
- Move in lots of directions, not just forward and back
- Bounce, swing and flow to build springiness
- Load long lines of the body, not just single muscles
- Stay consistent. Collagen remodels slower than muscle, so think months, not days.
$b$ where title = 'What is fascia, and why it matters';

update public.learn_articles set body = $b$
Your feet are the first thing to touch the ground in almost everything you do. If they're weak or stiff, everything above them has to work harder to make up for it.

## Barefoot work trains the base
Training barefoot gives your feet the mechanical stimulation that shoes take away. It loads the plantar fascia (the thick band under your arch) and the tendon of your anterior tibialis (the muscle on the front of your shin that lifts and controls your arch). Through mechanotransduction, that tissue adapts and gets stronger and springier.

## The upchain effect
The bottom of your foot links up through your calf and hamstring into your glutes (the superficial back line). When your foot grips and stays stable, especially through the big toe, your glutes can fire the way they're supposed to. When your foot collapses, your knees and low back often pick up the slack. A lot of low back tightness is your back compensating for work your glutes should be doing. Fix the foot, wake up the glutes, and the low back can stop overworking.

## Why it matters
- Better balance and landing mechanics
- A stronger, cleaner hip hinge
- More power when you jump, sprint and lift
- Less work dumped onto your knees and low back

## How we train it
- Foot strength work like toe yoga, short-foot holds and barefoot drills
- Heel raises that finish with a glute squeeze
- Single-leg hinges on a slant board, gripping the floor the whole time
$b$ where title = 'The foot-to-glute connection';

update public.learn_articles set body = $b$
Fascia is built from collagen, water and hyaluronic acid. The water and hyaluronic acid are what let your tissue glide and spring back. When fascia dries out or sits in one position all day, it gets stiff and tacky, and layers that should slide start to stick.

## Think of a sponge
A dry sponge is stiff. Squeeze it and let it soak, and it gets soft and springy again. Loading and unloading your tissue through movement helps fluid move through it. Researchers are still learning exactly how this works, but moving often clearly helps you feel less stiff.

## What helps
- Drink water steadily through the day, not all at once
- Get electrolytes from real food: salt, fruit, vegetables
- Break up long sitting with a few minutes of flow
- Use bouncing, swinging and rotation in your warm-ups
- Sleep. That's when your body does most of its repair.
$b$ where title = 'Hydrating your fascia';

update public.learn_articles set body = $b$
Tendons and fascia can stretch and snap back, storing energy and giving it back to you. It's free energy: the same idea as a kangaroo's bounce, and a big part of why good athletes look effortless.

## Stiff, springy ankles vs. leaky ones
Stiff, springy feet and ankles act like a loaded spring. They store energy when you land and release it on the next push, so you go faster and higher for less effort. Chronic ankle instability does the opposite: the ankle gives and wobbles, and that free energy leaks out instead of coming back to you. You end up working harder for less.

## How tissue becomes springy
Elastic tissue is built through mechanical tension. Quick, repeated loading tells your fascia and tendons (through mechanotransduction) to lay down collagen that is stiffer and more elastic.

## Why it matters
- Jump higher and run faster with less effort
- Smoother, more efficient movement
- Tissue that handles load better over time

## How we train it
- Pogos, bounces and low-level hops
- Loose swings and arm circles
- Quick, relaxed rhythms instead of slow, stiff grinding
- Start small and build gradually. Springy tissue is built over weeks and months.
$b$ where title = 'Elasticity: train to be springy';

update public.learn_articles set body = $b$
You don't need a perfect program to start. Here's a simple way to put a session together.

## A simple session
- Warm up: 2 or 3 moves from Move Better: Flow, Spine & Shoulders (5 minutes)
- Feet: 1 move from Move Better: Feet & Foot-to-Glute
- Main work: 3 or 4 moves from the goal you're training (Build Muscle, Power, Jump Higher or Get Faster)
- Finish: 1 or 2 moves from Move Better: Hips & Low Back

## Tips
- New to it? Start with the Start here row in each goal
- Save your favorites so they're one tap away
- Start with the Foundation version of a move and build up
- Quality over quantity. Smooth and controlled beats heavy and sloppy.
- Listen to your body. Stop any exercise that causes pain, and check with a healthcare provider if you have an injury or condition.
$b$ where title = 'How to use the library';

-- 22) Which part of the cover picture a card shows: top, bottom, whole (empty = middle).
alter table public.exercise_library add column if not exists crop text;

-- 23) Elite Complex tier ($35/mo): quiz-built programs, daily check-offs, food habits and food reads.
alter table public.memberships add column if not exists tier text not null default 'library';  -- library | elite (set by the Stripe webhook)

create or replace function public.my_tier() returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from profiles where id = auth.uid() and role = 'coach') then 'elite'
    else coalesce((select m.tier from memberships m
                   where lower(m.email) = lower(auth.jwt() ->> 'email')
                     and m.status in ('active', 'trialing', 'past_due')
                     and (m.current_period_end is null or m.current_period_end > now() - interval '3 days')), 'none')
  end;
$$;
grant execute on function public.my_tier() to authenticated;

-- One plan per member: their quiz answers, day swaps, start date and level adjustments.
create table if not exists public.member_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  swaps jsonb not null default '{}'::jsonb,
  start_date date not null default current_date,
  level_shift int not null default 0,
  last_check date,
  notify_time text not null default '07:00',
  updated_at timestamptz not null default now()
);
alter table public.member_plans enable row level security;
drop policy if exists "own plan" on public.member_plans;
create policy "own plan" on public.member_plans for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Check-offs: exercises (x:<id>), finished workouts (w:<day name>) and habits (h:<id>), one row per item per day.
create table if not exists public.member_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  item text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, item)
);
alter table public.member_logs enable row level security;
drop policy if exists "own logs" on public.member_logs;
create policy "own logs" on public.member_logs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Daily food habits Elite members check off. Edit the wording any time in Table Editor > elite_habits.
create table if not exists public.elite_habits (
  id serial primary key,
  label text not null,
  detail text,
  sort int not null default 0,
  hidden boolean not null default false
);
alter table public.elite_habits enable row level security;
drop policy if exists "read habits" on public.elite_habits;
create policy "read habits" on public.elite_habits for select to authenticated using (true);
drop policy if exists "coach edits habits" on public.elite_habits;
create policy "coach edits habits" on public.elite_habits for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'));
insert into public.elite_habits (label, detail, sort)
select v.label, v.detail, v.sort from (values
  ('Protein at every meal', 'A palm or two of meat, eggs, fish or Greek yogurt each time you eat.', 1),
  ('Real food first', 'Most of what you ate today came from an animal, the ground or a tree, not a package.', 2),
  ('Water through the day', 'Sip steadily all day. Add a pinch of salt if you sweat a lot.', 3),
  ('No sugary drinks', 'No soda, sweet coffee drinks or juice. Fruit is fine.', 4),
  ('Walk after a meal', '10 easy minutes after your biggest meal.', 5),
  ('Kitchen closed 2 hours before bed', 'Finish eating at least 2 hours before you sleep.', 6)
) as v(label, detail, sort)
where not exists (select 1 from public.elite_habits);

-- Food reads live with the Learn articles, marked section = 'food'.
alter table public.learn_articles add column if not exists section text not null default 'learn';

-- Starter food reads for Elite members (edit them in the app: Library > Learn, or skip if they exist).
insert into public.learn_articles (title, blurb, body, sort, section)
select v.title, v.blurb, v.body, v.sort, 'food' from (values
('How we eat: the Primal Roots plate', 'Simple rules that work for losing fat, building muscle or just feeling better.', $b$
Training is half the equation. What you eat is the other half. You don't need a perfect diet, just a few habits done most days.

## Build every plate the same way
- Start with protein: a palm or two of meat, eggs, fish or Greek yogurt
- Add color: fruit or vegetables
- Add a little fat for flavor: butter, olive oil, cheese, avocado
- Add carbs to match your day: more on training days (fruit, potatoes, rice), less on rest days

## Keep it simple
- Eat real food most of the time. If it has a long ingredient list, it's not real food.
- Eat at mealtimes instead of grazing all day
- Drink water, not calories
- Get most of your sweets from fruit

## Losing fat or building muscle?
- Losing fat: keep the protein high and the plates the same size or a little smaller. Walk after meals.
- Building muscle: eat the same way, just bigger plates and an extra meal or snack with protein.

This is general guidance, not medical advice. If you have a health condition, work with your doctor alongside these habits.
$b$, 1),
('Meal ideas', 'Easy breakfasts, lunches, dinners and snacks that hit the habits.', $b$
## Breakfast
- 3 or 4 eggs, fruit, coffee or tea
- Greek yogurt with berries and honey
- Steak and eggs
- Leftover dinner (it counts)

## Lunch
- Ground beef bowl: beef, rice or potatoes, salsa, cheese
- Big salad with chicken, olive oil and fruit on the side
- Burger patties with sweet potato fries baked in butter or tallow

## Dinner
- Steak, roasted potatoes and a vegetable
- Salmon, rice and fruit
- Slow cooker roast with carrots and potatoes
- Chicken thighs, sweet potatoes and a salad

## Snacks
- Beef jerky or beef sticks
- Cheese and fruit
- Hard-boiled eggs
- Cottage cheese or Greek yogurt
- A glass of whole milk

Cook once, eat twice: make extra dinner and it's tomorrow's lunch.
$b$, 2),
('Shopping list', 'What to keep in the house so the habits are easy.', $b$
## Protein
- Ground beef, steak, roasts
- Chicken thighs and drumsticks
- Eggs (a lot of them)
- Salmon or other fish
- Greek yogurt, cottage cheese

## Fruit and vegetables
- Berries, bananas, apples, oranges
- Potatoes and sweet potatoes
- Whatever vegetables you'll actually eat

## Fats and extras
- Butter, olive oil, tallow
- Cheese, whole milk
- Honey, salt

## Easy grabs
- Beef jerky or beef sticks
- Rice
- Frozen berries and frozen vegetables

## Skip or keep out of the house
- Soda and sweet drinks
- Chips, cookies and packaged snacks
- Anything you can't stop eating once you start
$b$, 3)
) as v(title, blurb, body, sort)
where not exists (select 1 from public.learn_articles where section = 'food');

-- 24) Curls are pulling exercises: take them out of Build Muscle > Push (they stay in Pull).
update public.exercise_library
set places = array_remove(places, 'Build Muscle::Push')
where name ilike '%curl%' and name not ilike '%towel%' and 'Build Muscle::Push' = any(places);

-- 25) The App Review account sees Elite Complex too, so Apple can review every screen.
update public.memberships set tier = 'elite' where email = 'appreview@primalroots.fit';

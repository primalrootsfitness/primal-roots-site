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

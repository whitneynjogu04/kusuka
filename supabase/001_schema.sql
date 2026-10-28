-- Kusuka · Supabase schema (Postgres)
-- Run in Supabase SQL Editor. Build order: 1–4 this week, 5–7 by Oct 14, messages later (Twilio).

-- 1. PROFILES: one row per signed-up user (clients and braiders)
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null check (role in ('client', 'braider')),
  full_name   text not null,
  campus      text default 'Princeton',
  hair_texture text check (hair_texture in ('3A','3B','3C','4A','4B','4C')), -- clients, optional
  created_at  timestamptz default now()
);

-- 2. BRAIDERS: extra details for braider accounts
create table braiders (
  id                   uuid primary key references profiles(id) on delete cascade,
  bio                  text,
  work_location        text check (work_location in ('salon', 'home', 'mobile')),
  travels_to_client    boolean default false,
  travel_radius_miles  int,
  license_status       text default 'unknown'
                       check (license_status in ('licensed', 'in_training', 'unlicensed', 'unknown')),
  onboarded_in_person  boolean default false,  -- "analog" braider we signed up ourselves
  has_social_media     boolean default false,  -- lets you compare analog vs social braiders in the pilot
  social_handle        text
);

-- Textures the braider SAYS they work with (self-reported)
create table braider_textures (
  braider_id uuid references braiders(id) on delete cascade,
  texture    text check (texture in ('3A','3B','3C','4A','4B','4C')),
  primary key (braider_id, texture)
);

-- 3. SERVICES: powers the style builder (style + size + length + hair included -> price, time, deposit)
create table services (
  id              uuid primary key default gen_random_uuid(),
  braider_id      uuid not null references braiders(id) on delete cascade,
  style           text not null,               -- e.g. 'knotless box braids'
  size            text check (size in ('small', 'medium', 'large', 'jumbo')),
  length          text check (length in ('shoulder', 'mid-back', 'waist', 'butt')),
  hair_included   boolean default false,
  price_cents     int not null,
  duration_min    int not null,
  deposit_cents   int not null default 0,
  active          boolean default true
);

-- 4. PORTFOLIO: photos/videos of past work (files live in Supabase Storage, bucket 'portfolio')
create table portfolio_items (
  id          uuid primary key default gen_random_uuid(),
  braider_id  uuid not null references braiders(id) on delete cascade,
  media_url   text not null,
  media_type  text check (media_type in ('photo', 'video')),
  style       text,
  texture     text,
  caption     text,
  created_at  timestamptz default now()
);

-- 5. AVAILABILITY: weekly hours + blocked dates (exam weeks, breaks)
create table availability (
  id          uuid primary key default gen_random_uuid(),
  braider_id  uuid not null references braiders(id) on delete cascade,
  weekday     int check (weekday between 0 and 6),   -- 0 = Sunday
  start_time  time not null,
  end_time    time not null
);

create table blocked_dates (
  braider_id  uuid references braiders(id) on delete cascade,
  day         date,
  primary key (braider_id, day)
);

-- 6. BOOKINGS: also where your pilot metrics come from
create table bookings (
  id                  uuid primary key default gen_random_uuid(),
  client_id           uuid not null references profiles(id),
  braider_id          uuid not null references braiders(id),
  service_id          uuid not null references services(id),
  start_at            timestamptz not null,
  location_type       text check (location_type in ('braider', 'client', 'campus_spot')),
  status              text default 'requested'
                      check (status in ('requested', 'confirmed', 'completed', 'cancelled', 'no_show')),
  quoted_price_cents  int not null,     -- from style builder
  final_price_cents   int,              -- metric: does the quote match the final price?
  deposit_cents       int,
  booking_fee_cents   int default 400,  -- the $4 client fee
  stripe_payment_id   text,
  search_started_at   timestamptz,      -- metric: time to find and book
  created_at          timestamptz default now()
);

-- 7. REVIEWS: the selling point. One per completed booking, tagged with the CLIENT's texture
create table reviews (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid unique not null references bookings(id) on delete cascade,
  rating          int not null check (rating between 1 and 5),
  photo_url       text,
  client_texture  text check (client_texture in ('3A','3B','3C','4A','4B','4C')),
  comment         text,
  created_at      timestamptz default now()
);

-- "9 verified 4C clients" on each profile
create view verified_texture_counts as
select b.braider_id, r.client_texture, count(*) as verified_reviews, round(avg(r.rating), 1) as avg_rating
from reviews r join bookings b on b.id = r.booking_id
where r.client_texture is not null
group by b.braider_id, r.client_texture;

-- ROW LEVEL SECURITY (Supabase requires this for safety)
alter table profiles        enable row level security;
alter table braiders        enable row level security;
alter table braider_textures enable row level security;
alter table services        enable row level security;
alter table portfolio_items enable row level security;
alter table availability    enable row level security;
alter table blocked_dates   enable row level security;
alter table bookings        enable row level security;
alter table reviews         enable row level security;

-- Anyone signed in can browse braider info
create policy "read profiles"  on profiles        for select using (auth.role() = 'authenticated');
create policy "read braiders"  on braiders        for select using (true);
create policy "read textures"  on braider_textures for select using (true);
create policy "read services"  on services        for select using (true);
create policy "read portfolio" on portfolio_items for select using (true);
create policy "read hours"     on availability    for select using (true);
create policy "read reviews"   on reviews         for select using (true);

-- Users edit only their own rows
create policy "own profile"    on profiles  for all using (auth.uid() = id);
create policy "own braider"    on braiders  for all using (auth.uid() = id);
create policy "own services"   on services  for all using (auth.uid() = braider_id);
create policy "own portfolio"  on portfolio_items for all using (auth.uid() = braider_id);
create policy "own hours"      on availability for all using (auth.uid() = braider_id);
create policy "own blocks"     on blocked_dates for all using (auth.uid() = braider_id);
create policy "own textures"   on braider_textures for all using (auth.uid() = braider_id);

-- Bookings visible to the client and braider involved
create policy "see own bookings" on bookings for select
  using (auth.uid() in (client_id, braider_id));
create policy "client books" on bookings for insert
  with check (auth.uid() = client_id);
create policy "parties update booking" on bookings for update
  using (auth.uid() in (client_id, braider_id));

-- VERIFIED REVIEWS: only the client of a COMPLETED booking can review it
create policy "verified review only" on reviews for insert
  with check (exists (
    select 1 from bookings b
    where b.id = booking_id
      and b.client_id = auth.uid()
      and b.status = 'completed'
  ));

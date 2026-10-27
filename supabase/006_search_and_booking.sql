-- 006: ZIP-code locations, a richer search function, and booking payment columns.
-- Safe to run more than once, and even if 004 already ran.

drop function if exists braiders_near_campus(text);
drop function if exists braiders_near_campus();

-- 1. Braider location columns (ZIP level only, never an exact address)
alter table braiders add column if not exists zip_code  text;
alter table braiders add column if not exists area_name text;
alter table braiders add column if not exists latitude  double precision;
alter table braiders add column if not exists longitude double precision;

-- 2. ZIP lookup table (approximate centre points; add rows any time)
create table if not exists zip_locations (
  zip_code  text primary key,
  area_name text not null,
  latitude  double precision not null,
  longitude double precision not null
);
alter table zip_locations enable row level security;
drop policy if exists "read zips" on zip_locations;
create policy "read zips" on zip_locations for select using (true);

insert into zip_locations (zip_code, area_name, latitude, longitude) values
  ('08540', 'Princeton',             40.36, -74.66),
  ('08542', 'Princeton (downtown)',  40.35, -74.66),
  ('08544', 'Princeton University',  40.35, -74.66),
  ('08550', 'West Windsor',          40.30, -74.62),
  ('08536', 'Plainsboro',            40.33, -74.57),
  ('08648', 'Lawrenceville',         40.29, -74.73),
  ('08534', 'Pennington',            40.33, -74.79),
  ('08525', 'Hopewell',              40.39, -74.76),
  ('08558', 'Skillman',              40.42, -74.71),
  ('08619', 'Hamilton',              40.24, -74.69),
  ('08608', 'Trenton',               40.22, -74.77),
  ('08618', 'Trenton (west)',        40.24, -74.78),
  ('08852', 'Monmouth Junction',     40.38, -74.55),
  ('08901', 'New Brunswick',         40.49, -74.45)
on conflict (zip_code) do nothing;

-- 3. Fill a braider's area + map point automatically from their ZIP
create or replace function set_braider_location() returns trigger
language plpgsql as $$
begin
  if new.zip_code is not null then
    select z.area_name, z.latitude, z.longitude
      into new.area_name, new.latitude, new.longitude
      from zip_locations z where z.zip_code = new.zip_code;
  end if;
  return new;
end $$;

drop trigger if exists braider_location on braiders;
create trigger braider_location before insert or update of zip_code on braiders
  for each row execute function set_braider_location();

-- 4. Booking payment columns (Stripe test mode)
alter table bookings add column if not exists paid_at timestamptz;
alter table bookings add column if not exists stripe_session_id text;

-- 5. Search: braiders sorted by distance from campus, with what the results cards show.
--    Braiders without a ZIP still appear, at the end of the list.
drop function if exists braiders_near_campus(text);
create function braiders_near_campus(p_texture text default null)
returns table (
  braider_id uuid,
  full_name text,
  area_name text,
  distance_miles numeric,
  travels_to_client boolean,
  license_status text,
  verified_reviews bigint,
  avg_rating numeric,
  from_price_cents int,
  cover_url text
)
language sql stable as $$
  select
    b.id,
    p.full_name,
    b.area_name,
    case when b.latitude is null then null else
      round((3958.8 * 2 * asin(sqrt(
        power(sin(radians(b.latitude - 40.3430) / 2), 2) +
        cos(radians(40.3430)) * cos(radians(b.latitude)) *
        power(sin(radians(b.longitude + 74.6514) / 2), 2)
      )))::numeric, 1)
    end,
    b.travels_to_client,
    b.license_status,
    coalesce(v.verified_reviews, 0),
    v.avg_rating,
    (select min(s.price_cents) from services s where s.braider_id = b.id and s.active),
    (select pi.media_url from portfolio_items pi
      where pi.braider_id = b.id and pi.media_type = 'photo'
      order by pi.created_at limit 1)
  from braiders b
  join profiles p on p.id = b.id
  left join verified_texture_counts v
    on v.braider_id = b.id and v.client_texture = p_texture
  where p_texture is null or exists (
    select 1 from braider_textures t where t.braider_id = b.id and t.texture = p_texture)
  order by 4 nulls last;
$$;

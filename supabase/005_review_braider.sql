-- 005: store the braider on each review, then make verified_texture_counts
-- a normal (security invoker) view. Clears Supabase's "security definer view" warning.
-- Run after 003, before 006.

alter table reviews add column if not exists braider_id uuid references braiders(id);

-- Fill braider_id automatically from the booking when a review is written
create or replace function set_review_braider() returns trigger
language plpgsql as $$
begin
  select b.braider_id into new.braider_id
  from bookings b where b.id = new.booking_id;
  return new;
end $$;

drop trigger if exists review_braider on reviews;
create trigger review_braider before insert on reviews
  for each row execute function set_review_braider();

-- Same view, now reading only the public reviews table
create or replace view verified_texture_counts
with (security_invoker = true) as
select braider_id, client_texture,
       count(*) as verified_reviews,
       round(avg(rating), 1) as avg_rating
from reviews
where client_texture is not null
group by braider_id, client_texture;

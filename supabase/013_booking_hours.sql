-- 013: a booking must fall inside the braider's weekly hours and not on a blocked day.
-- Times are New York local time (the Princeton pilot).
create or replace function check_booking_hours()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  local_start timestamp := new.start_at at time zone 'America/New_York';
  local_end timestamp;
  dur int;
begin
  select duration_min into dur from services where id = new.service_id;
  local_end := local_start + make_interval(mins => coalesce(dur, 60));

  if not exists (select 1 from availability where braider_id = new.braider_id) then
    raise exception 'This braider hasn''t set their hours yet.';
  end if;

  if exists (select 1 from blocked_dates
             where braider_id = new.braider_id and day = local_start::date) then
    raise exception 'The braider isn''t taking bookings on that day.';
  end if;

  if not exists (
    select 1 from availability a
    where a.braider_id = new.braider_id
      and a.weekday = extract(dow from local_start)::int
      and local_start::time >= a.start_time
      and local_end::time <= a.end_time
      and local_end::date = local_start::date
  ) then
    raise exception 'That time is outside the braider''s hours.';
  end if;

  return new;
end;
$$;

drop trigger if exists bookings_check_hours on bookings;
create trigger bookings_check_hours
  before insert on bookings
  for each row execute function check_booking_hours();

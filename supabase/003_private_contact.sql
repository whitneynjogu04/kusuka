-- Run once in Supabase SQL Editor, after 002_braider_phone.sql.
-- Goal: a braider's phone is visible ONLY to the braider and to clients
-- with a confirmed or completed booking with them. Never on the public profile.

-- 1. Private contact table
create table if not exists braider_contacts (
  braider_id uuid primary key references braiders(id) on delete cascade,
  phone      text not null
);
alter table braider_contacts enable row level security;

create policy "braider manages own contact" on braider_contacts for all
  using (auth.uid() = braider_id) with check (auth.uid() = braider_id);

create policy "booked client sees contact" on braider_contacts for select
  using (exists (
    select 1 from bookings b
    where b.braider_id = braider_contacts.braider_id
      and b.client_id = auth.uid()
      and b.status in ('confirmed', 'completed')
  ));

-- 2. Move any phones already saved, then remove the public column
insert into braider_contacts (braider_id, phone)
  select id, phone from braiders where phone is not null
  on conflict (braider_id) do update set phone = excluded.phone;
alter table braiders drop column if exists phone;

-- 3. Close loopholes: a client must not be able to mark their own booking
--    confirmed (that would unlock the phone without paying).
drop policy if exists "client books" on bookings;
create policy "client books" on bookings for insert
  with check (auth.uid() = client_id and status = 'requested');

drop policy if exists "parties update booking" on bookings;
create policy "braider updates own bookings" on bookings for update
  using (auth.uid() = braider_id);
-- Payment confirmation and client cancellations will go through
-- Edge Functions (server-side), not direct updates from the app.

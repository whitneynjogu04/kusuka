-- 014: braiders can dispute a review, and clients can see a braider's days off.
-- Run after 013 in the Supabase SQL editor.
--
-- How a dispute works:
--   1. The braider disputes one of their reviews from the dashboard (status 'open').
--   2. Kusuka looks at it in the Supabase table editor and sets status to
--      'kept' (the review stays) or 'removed' (the review is hidden everywhere),
--      optionally with a resolution_note the braider will see.
--   Braiders can't change a dispute after sending it, and clients never see disputes.

create table if not exists review_disputes (
  id               uuid primary key default gen_random_uuid(),
  review_id        uuid unique not null references reviews(id) on delete cascade,
  braider_id       uuid not null references braiders(id) on delete cascade,
  reason           text not null check (char_length(reason) between 10 and 1000),
  status           text not null default 'open' check (status in ('open', 'kept', 'removed')),
  resolution_note  text,
  created_at       timestamptz not null default now(),
  resolved_at      timestamptz
);

alter table review_disputes enable row level security;

drop policy if exists "braider sees own disputes" on review_disputes;
create policy "braider sees own disputes" on review_disputes for select
  using (auth.uid() = braider_id);

-- A braider can only open a dispute on a review of their own work, and only as 'open'.
drop policy if exists "braider disputes own review" on review_disputes;
create policy "braider disputes own review" on review_disputes for insert
  with check (
    auth.uid() = braider_id
    and status = 'open'
    and resolution_note is null
    and resolved_at is null
    and exists (select 1 from reviews r where r.id = review_id and r.braider_id = auth.uid())
  );
-- No update or delete policy: only Kusuka (the Supabase dashboard) resolves disputes.

-- A review removed after a dispute is hidden from everyone using the app.
-- verified_texture_counts and the search use the reader's permissions, so the
-- removed review also drops out of the "verified clients" counts and ratings.
alter table reviews add column if not exists removed_at timestamptz;

drop policy if exists "read reviews" on reviews;
create policy "read reviews" on reviews for select
  using (removed_at is null);

-- When Kusuka changes a dispute's status, stamp it and hide or restore the review.
create or replace function apply_dispute_resolution()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    new.resolved_at := case when new.status = 'open' then null else now() end;
    update reviews
       set removed_at = case when new.status = 'removed' then now() else null end
     where id = new.review_id;
  end if;
  return new;
end;
$$;

drop trigger if exists review_dispute_resolved on review_disputes;
create trigger review_dispute_resolved
  before update on review_disputes
  for each row execute function apply_dispute_resolution();

-- Days off: clients can now see which dates a braider isn't taking bookings,
-- so they don't pick a date the booking check (013) will refuse.
drop policy if exists "read blocks" on blocked_dates;
create policy "read blocks" on blocked_dates for select using (true);

-- 011: flexible services like other booking sites.
-- Free-text size and length, a description, "starting at" prices,
-- and photos linked to the exact service they show.

alter table services drop constraint if exists services_size_check;
alter table services drop constraint if exists services_length_check;

alter table services add column if not exists description text;
alter table services add column if not exists price_type text not null default 'fixed';
alter table services drop constraint if exists services_price_type_check;
alter table services add constraint services_price_type_check check (price_type in ('fixed', 'starting_at'));

alter table portfolio_items add column if not exists service_id uuid references services(id) on delete set null;

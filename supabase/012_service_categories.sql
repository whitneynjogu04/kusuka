-- 012: braider-made categories for their service menu (e.g. "Braids", "Weaves", "Hair included deals").
create table if not exists service_categories (
  id          uuid primary key default gen_random_uuid(),
  braider_id  uuid not null references braiders(id) on delete cascade,
  name        text not null,
  position    int  not null default 0,
  created_at  timestamptz default now()
);
alter table service_categories enable row level security;
drop policy if exists "read categories" on service_categories;
create policy "read categories" on service_categories for select using (true);
drop policy if exists "own categories" on service_categories;
create policy "own categories" on service_categories for all
  using (auth.uid() = braider_id) with check (auth.uid() = braider_id);

alter table services add column if not exists category_id uuid references service_categories(id) on delete set null;

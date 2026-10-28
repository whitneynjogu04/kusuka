-- 010: let anyone (even signed-out visitors opening a shared link) see BRAIDER names.
-- Student profiles stay private to signed-in users.
drop policy if exists "public braider profiles" on profiles;
create policy "public braider profiles" on profiles for select using (role = 'braider');

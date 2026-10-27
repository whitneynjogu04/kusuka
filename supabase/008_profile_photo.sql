-- 008: braider profile photo (stored in the portfolio bucket, braider's own folder)
alter table braiders add column if not exists profile_photo_url text;

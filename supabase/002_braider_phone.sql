-- Run once in Supabase SQL Editor (after kusuka_schema.sql).
-- Adds the braider's phone number for booking texts.
alter table braiders add column if not exists phone text;

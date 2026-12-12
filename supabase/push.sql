-- Ahmed's Productivity Manager — closed-app Web Push tables
-- Run this once in the Supabase SQL Editor (after supabase/schema.sql is optional;
-- these tables are standalone and do not need auth).

-- Small helper: the browser sends its random device key in the x-device-key header.
create or replace function public.apm_device_key()
returns text
language sql
stable
as $$
  select coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-device-key'
$$;

grant execute on function public.apm_device_key() to anon, authenticated;

-- 1. One row per browser / installed app that receives push reminders.
create table if not exists public.apm_push_devices (
  id uuid primary key default gen_random_uuid(),
  device_key text not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  label text,
  updated_at timestamptz not null default now()
);

-- 2. Upcoming reminders uploaded by the app (next 7 days).
create table if not exists public.apm_scheduled_pushes (
  id uuid primary key default gen_random_uuid(),
  device_key text not null,
  tag text not null,
  fires_at timestamptz not null,
  title text not null,
  body text,
  payload jsonb not null default '{}'::jsonb,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (device_key, tag)
);

create index if not exists apm_scheduled_pushes_due_idx
  on public.apm_scheduled_pushes (fires_at)
  where sent_at is null;

create index if not exists apm_scheduled_pushes_device_idx
  on public.apm_scheduled_pushes (device_key);

alter table public.apm_push_devices enable row level security;
alter table public.apm_scheduled_pushes enable row level security;

grant select, insert, update, delete on public.apm_push_devices to anon, authenticated;
grant select, insert, update, delete on public.apm_scheduled_pushes to anon, authenticated;

drop policy if exists "Device manages own subscription" on public.apm_push_devices;
create policy "Device manages own subscription"
  on public.apm_push_devices for all
  to anon, authenticated
  using (device_key = public.apm_device_key())
  with check (device_key = public.apm_device_key());

drop policy if exists "Device manages own schedule" on public.apm_scheduled_pushes;
create policy "Device manages own schedule"
  on public.apm_scheduled_pushes for all
  to anon, authenticated
  using (device_key = public.apm_device_key())
  with check (device_key = public.apm_device_key());

-- The edge function uses the service role key, so it bypasses RLS.

-- 3. Optional cleanup: drop old sent rows after 7 days.
drop policy if exists "Device deletes own old rows" on public.apm_scheduled_pushes;

-- 4. Cron: run the send-reminders function every minute.
-- Enable pg_cron + pg_net first (Dashboard -> Database -> Extensions),
-- then run this block after replacing the project ref and the cron secret:
--
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'apm-send-reminders',
--   '* * * * *',
--   $$
--     select net.http_post(
--       url := 'https://<PROJECT-REF>.supabase.co/functions/v1/send-reminders',
--       headers := jsonb_build_object(
--         'Content-Type', 'application/json',
--         'x-cron-secret', '<CRON_SECRET>'
--       ),
--       body := '{}'::jsonb
--     );
--   $$
-- );

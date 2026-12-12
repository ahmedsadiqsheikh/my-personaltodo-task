-- Ahmed's Productivity Manager — Supabase schema for cloud sync
-- Run this in the Supabase SQL Editor. Safe to run more than once.

-- 1. Auth users own their rows. The app uses Supabase Auth (email + password);
--    the client never picks user_id itself, RLS checks it.

create table if not exists public.user_modules (
  user_id uuid not null references auth.users(id) on delete cascade,
  module_key text not null, -- 'tasks' | 'categories' | 'supplies' | 'aptech' | 'coaching_entries' | 'coaching_tests' | 'goals' | 'rotation'
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, module_key)
);

alter table public.user_modules enable row level security;

drop policy if exists "Users can read their own modules" on public.user_modules;
create policy "Users can read their own modules"
  on public.user_modules for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own modules" on public.user_modules;
create policy "Users can insert their own modules"
  on public.user_modules for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own modules" on public.user_modules;
create policy "Users can update their own modules"
  on public.user_modules for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own modules" on public.user_modules;
create policy "Users can delete their own modules"
  on public.user_modules for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_modules to authenticated;

create index if not exists user_modules_user_idx
  on public.user_modules (user_id, updated_at desc);

-- 2. Web Push subscriptions (closed-app reminders on Redmi 14C and Windows PC).
--    See push.sql for the device-key based tables used by the reminder sender.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_label text,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Users manage their own push subscriptions" on public.push_subscriptions;
create policy "Users manage their own push subscriptions"
  on public.push_subscriptions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

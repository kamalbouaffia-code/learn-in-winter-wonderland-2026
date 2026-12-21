-- Run this entire script in Supabase: SQL Editor > New query > Run.
create extension if not exists pgcrypto;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null unique,
  email text,
  qr_token uuid not null unique default gen_random_uuid(),
  registered_at timestamptz not null default now(),
  checked_in boolean not null default false,
  checked_in_at timestamptz
);

create table if not exists public.event_state (
  id integer primary key default 1 check (id = 1),
  lighting jsonb not null default '{"mode":"solid","color":"#d9c28a","brightness":100,"effect":"none","active":false}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.event_state (id)
values (1)
on conflict (id) do nothing;

alter table public.participants enable row level security;
alter table public.event_state enable row level security;

-- No public policies are created. The application accesses data through the
-- server-side service-role key, which must never be placed in browser code.
create index if not exists participants_registered_at_idx
  on public.participants (registered_at desc);
create index if not exists participants_checked_in_idx
  on public.participants (checked_in);

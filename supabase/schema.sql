-- ============================================================================
-- ARC 616 — SUPABASE FREE-TIER CLOUD SYNC SCHEMA
-- Paste and run once in Supabase Dashboard → SQL Editor
-- ============================================================================

create table if not exists public.arc616_records (
  user_id text not null,
  store_name text not null,
  record_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, store_name, record_id)
);

create index if not exists idx_arc616_records_user_updated
  on public.arc616_records (user_id, updated_at);

-- Enable Row Level Security (RLS)
alter table public.arc616_records enable row level security;

-- Namespace policy using your private Sync Profile ID (UUIDv4).
-- For stricter multi-user auth later, swap to auth.uid()::text = user_id.
drop policy if exists "arc616_records_anon_rw" on public.arc616_records;
create policy "arc616_records_anon_rw"
  on public.arc616_records
  for all
  to anon, authenticated
  using (true)
  with check (true);

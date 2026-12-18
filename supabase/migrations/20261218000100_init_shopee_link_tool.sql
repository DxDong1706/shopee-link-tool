-- ============================================================================
-- Shopee Link Tool — Initial Supabase Schema, Indexes, Triggers & RLS Policies
-- ============================================================================

-- Ensure pgcrypto/gen_random_uuid support
create extension if not exists pgcrypto with schema extensions;

-- Private schema for internal trigger functions (not exposed via PostgREST)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Shared updated_at trigger function (SECURITY INVOKER, fixed search_path)
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Table: public.profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.handle_updated_at();

-- Auto-create a profile row whenever a new auth.users account is created
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  initial_name text;
begin
  initial_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Người dùng'
  );

  insert into public.profiles (id, display_name)
  values (new.id, left(initial_name, 100))
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. Table: public.processing_history
-- ----------------------------------------------------------------------------
create table if not exists public.processing_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  original_content text not null,
  old_links jsonb not null default '[]'::jsonb check (jsonb_typeof(old_links) = 'array'),
  new_links jsonb not null default '[]'::jsonb check (jsonb_typeof(new_links) = 'array'),
  result_content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_processing_history_user_created_at
  on public.processing_history (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Table: public.saved_posts
-- ----------------------------------------------------------------------------
create table if not exists public.saved_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 200),
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_posts_user_updated_at
  on public.saved_posts (user_id, updated_at desc);

drop trigger if exists trg_saved_posts_updated_at on public.saved_posts;
create trigger trg_saved_posts_updated_at
  before update on public.saved_posts
  for each row
  execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Privileges & Row Level Security (RLS)
-- ----------------------------------------------------------------------------
revoke all on public.profiles, public.processing_history, public.saved_posts from anon;
grant select, insert, update, delete on public.profiles, public.processing_history, public.saved_posts to authenticated;

alter table public.profiles enable row level security;
alter table public.processing_history enable row level security;
alter table public.saved_posts enable row level security;

-- profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- processing_history policies
drop policy if exists "processing_history_select_own" on public.processing_history;
create policy "processing_history_select_own"
  on public.processing_history
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "processing_history_insert_own" on public.processing_history;
create policy "processing_history_insert_own"
  on public.processing_history
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "processing_history_update_own" on public.processing_history;
create policy "processing_history_update_own"
  on public.processing_history
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "processing_history_delete_own" on public.processing_history;
create policy "processing_history_delete_own"
  on public.processing_history
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- saved_posts policies
drop policy if exists "saved_posts_select_own" on public.saved_posts;
create policy "saved_posts_select_own"
  on public.saved_posts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_posts_insert_own" on public.saved_posts;
create policy "saved_posts_insert_own"
  on public.saved_posts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_posts_update_own" on public.saved_posts;
create policy "saved_posts_update_own"
  on public.saved_posts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_posts_delete_own" on public.saved_posts;
create policy "saved_posts_delete_own"
  on public.saved_posts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. Enable Realtime sync for multi-device updates (RLS enforced by Realtime)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'processing_history'
  ) then
    alter publication supabase_realtime add table public.processing_history;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'saved_posts'
  ) then
    alter publication supabase_realtime add table public.saved_posts;
  end if;
end
$$;

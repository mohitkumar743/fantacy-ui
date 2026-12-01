begin;

-- Keep historical profiles and tasks, but allow new accounts independent of auth.users.
alter table public.profiles drop constraint if exists profiles_id_fkey;
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop function if exists public.accept_task(uuid);
drop function if exists public.save_my_country(text);

create table public.app_accounts (
  id uuid primary key references public.profiles (id) on delete cascade,
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  verified_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.pending_signups (
  email text primary key check (email = lower(email)),
  full_name text not null,
  password_hash text not null,
  helper_type text check (helper_type in ('individual', 'business')),
  business_name text,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table public.app_sessions (
  token_hash text primary key,
  account_id uuid not null references public.app_accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index app_sessions_account_id_idx on public.app_sessions (account_id);
create index app_sessions_expires_at_idx on public.app_sessions (expires_at);

alter table public.app_accounts enable row level security;
alter table public.pending_signups enable row level security;
alter table public.app_sessions enable row level security;

-- The Express backend is the only writer. Old Supabase Auth tokens cannot mutate
-- accounts, helper profiles, task payments, or task ownership via PostgREST.
revoke all on public.profiles, public.helper_profiles, public.tasks,
  public.task_payments, public.task_acceptances from anon, authenticated;
revoke all on public.app_accounts, public.pending_signups,
  public.app_sessions from anon, authenticated;

commit;

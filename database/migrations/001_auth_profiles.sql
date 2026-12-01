begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.helper_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  account_type text not null check (account_type in ('individual', 'business')),
  business_name text,
  onboarding_status text not null default 'draft'
    check (onboarding_status in ('draft', 'pending_verification', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_name_required check (account_type <> 'business' or nullif(btrim(business_name), '') is not null)
);

alter table public.profiles enable row level security;
alter table public.helper_profiles enable row level security;

create policy "Users can read their profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can read their helper profile"
  on public.helper_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  if new.raw_user_meta_data ->> 'signup_intent' = 'helper' then
    insert into public.helper_profiles (user_id, account_type, business_name)
    values (
      new.id,
      case when new.raw_user_meta_data ->> 'helper_type' = 'business' then 'business' else 'individual' end,
      nullif(btrim(new.raw_user_meta_data ->> 'business_name'), '')
    );
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

commit;

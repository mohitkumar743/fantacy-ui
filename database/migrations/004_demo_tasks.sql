begin;

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  owner_name text not null,
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  budget_paise bigint not null check (budget_paise > 10000),
  posting_fee_paise integer not null default 10000 check (posting_fee_paise = 10000),
  helper_budget_paise bigint generated always as (budget_paise - posting_fee_paise) stored,
  schedule text not null check (schedule in ('flexible', 'due-date', 'date-range')),
  due_date date,
  start_date date,
  end_date date,
  preferred_helper_name text,
  status text not null default 'published' check (status = 'published'),
  payment_mode text not null default 'demo' check (payment_mode = 'demo'),
  created_at timestamptz not null default now(),
  published_at timestamptz not null default now(),
  constraint task_schedule_dates check (
    (schedule = 'flexible' and due_date is null and start_date is null and end_date is null) or
    (schedule = 'due-date' and due_date is not null and start_date is null and end_date is null) or
    (schedule = 'date-range' and due_date is null and start_date is not null and end_date is not null and start_date <= end_date)
  )
);

create index tasks_published_at_idx on public.tasks (published_at desc) where status = 'published';
create index tasks_owner_id_idx on public.tasks (owner_id);

create table public.task_payments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null unique references public.tasks (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  amount_paise integer not null check (amount_paise = 10000),
  mode text not null check (mode = 'demo'),
  status text not null check (status = 'succeeded'),
  created_at timestamptz not null default now()
);

create index task_payments_owner_id_idx on public.task_payments (owner_id);

alter table public.tasks enable row level security;
alter table public.task_payments enable row level security;

create policy "Anyone can read published tasks"
  on public.tasks for select to anon, authenticated
  using (status = 'published');

create policy "Users can read their demo payments"
  on public.task_payments for select to authenticated
  using ((select auth.uid()) = owner_id);

grant select on public.tasks to anon, authenticated;
grant select on public.task_payments to authenticated;

create function public.create_demo_paid_task(
  p_description text,
  p_budget_paise bigint,
  p_schedule text,
  p_due_date date default null,
  p_start_date date default null,
  p_end_date date default null,
  p_preferred_helper_name text default null
)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_owner_name text;
  v_task public.tasks;
begin
  if v_owner_id is null then
    raise exception 'Sign in required';
  end if;

  select coalesce(nullif(btrim(full_name), ''), 'Fantasy member')
    into v_owner_name
    from public.profiles
    where id = v_owner_id;
  if v_owner_name is null then
    raise exception 'Profile not found';
  end if;

  if p_description is null or char_length(btrim(p_description)) not between 10 and 2000 then
    raise exception 'Description must be between 10 and 2000 characters';
  end if;
  if p_budget_paise is null or p_budget_paise <= 10000 then
    raise exception 'Budget must be more than ₹100';
  end if;
  if p_schedule not in ('flexible', 'due-date', 'date-range') then
    raise exception 'Invalid schedule';
  end if;
  if p_preferred_helper_name is not null and char_length(p_preferred_helper_name) > 150 then
    raise exception 'Helper name is too long';
  end if;

  insert into public.tasks (
    owner_id, owner_name, description, budget_paise, schedule,
    due_date, start_date, end_date, preferred_helper_name
  ) values (
    v_owner_id, v_owner_name, btrim(p_description), p_budget_paise, p_schedule,
    p_due_date, p_start_date, p_end_date, nullif(btrim(p_preferred_helper_name), '')
  ) returning * into v_task;

  insert into public.task_payments (task_id, owner_id, amount_paise, mode, status)
  values (v_task.id, v_owner_id, 10000, 'demo', 'succeeded');

  return v_task;
end;
$$;

revoke all on function public.create_demo_paid_task(text, bigint, text, date, date, date, text) from public;
grant execute on function public.create_demo_paid_task(text, bigint, text, date, date, date, text) to authenticated;

commit;

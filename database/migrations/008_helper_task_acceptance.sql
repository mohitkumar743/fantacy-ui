begin;

alter table public.helper_profiles
  add column aadhaar_last4 text check (aadhaar_last4 ~ '^[0-9]{4}$'),
  add column business_certificate_last4 text check (business_certificate_last4 ~ '^[A-Z0-9]{4}$'),
  add column identity_submitted_at timestamptz;

alter table public.tasks drop constraint tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status in ('published', 'accepted'));

drop policy "Anyone can read published tasks" on public.tasks;
create policy "Anyone can read visible tasks"
  on public.tasks for select to anon, authenticated
  using (status in ('published', 'accepted'));

create table public.task_acceptances (
  task_id uuid primary key references public.tasks (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  helper_id uuid not null references public.profiles (id) on delete cascade,
  helper_name text not null,
  accepted_at timestamptz not null default now(),
  constraint helper_cannot_accept_own_task check (owner_id <> helper_id)
);

create index task_acceptances_helper_id_idx on public.task_acceptances (helper_id, accepted_at desc);
create index task_acceptances_owner_id_idx on public.task_acceptances (owner_id, accepted_at desc);

alter table public.task_acceptances enable row level security;
create policy "Owners and helpers can read their acceptances"
  on public.task_acceptances for select to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = helper_id);
grant select on public.task_acceptances to authenticated;

create function public.accept_task(p_task_id uuid)
returns public.task_acceptances
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_helper_id uuid := auth.uid();
  v_task public.tasks;
  v_helper public.helper_profiles;
  v_helper_name text;
  v_acceptance public.task_acceptances;
begin
  if v_helper_id is null then
    raise exception 'Sign in required';
  end if;

  select * into v_task from public.tasks where id = p_task_id for update;
  if not found then
    raise exception 'Task not found';
  end if;
  if v_task.owner_id = v_helper_id then
    raise exception 'You cannot accept your own task';
  end if;
  if v_task.status <> 'published' then
    raise exception 'This task has already been accepted';
  end if;

  select * into v_helper from public.helper_profiles where user_id = v_helper_id;
  if not found or v_helper.identity_submitted_at is null or
    (v_helper.account_type = 'individual' and v_helper.aadhaar_last4 is null) or
    (v_helper.account_type = 'business' and v_helper.business_certificate_last4 is null) then
    raise exception 'Helper setup required';
  end if;

  select coalesce(nullif(btrim(full_name), ''), 'Fantasy helper')
    into v_helper_name from public.profiles where id = v_helper_id;

  insert into public.task_acceptances (task_id, owner_id, helper_id, helper_name)
  values (v_task.id, v_task.owner_id, v_helper_id, v_helper_name)
  returning * into v_acceptance;

  update public.tasks set status = 'accepted' where id = v_task.id;
  return v_acceptance;
end;
$$;

revoke all on function public.accept_task(uuid) from public;
grant execute on function public.accept_task(uuid) to authenticated;

commit;

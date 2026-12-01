begin;

alter table public.tasks
  add column title text check (char_length(title) between 5 and 100),
  add column summary text check (char_length(summary) between 10 and 240),
  add column task_location text check (char_length(task_location) between 1 and 120);

create function public.create_demo_paid_task_v3(
  p_description text,
  p_budget_paise bigint,
  p_schedule text,
  p_category text,
  p_title text,
  p_summary text,
  p_task_location text default null,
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
    raise exception 'Budget must be more than 100 rupees';
  end if;
  if p_schedule not in ('flexible', 'due-date', 'date-range') then
    raise exception 'Invalid schedule';
  end if;
  if p_category not in ('Travel', 'Design', 'Technology', 'Education', 'Delivery', 'Home & Repairs', 'Events', 'Writing & Translation', 'Business', 'Other') then
    raise exception 'Invalid category';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 5 and 100 then
    raise exception 'Invalid title';
  end if;
  if p_summary is null or char_length(btrim(p_summary)) not between 10 and 240 then
    raise exception 'Invalid summary';
  end if;
  if p_task_location is not null and char_length(btrim(p_task_location)) > 120 then
    raise exception 'Invalid location';
  end if;
  if p_preferred_helper_name is not null and char_length(p_preferred_helper_name) > 150 then
    raise exception 'Helper name is too long';
  end if;

  insert into public.tasks (
    owner_id, owner_name, description, budget_paise, schedule, category,
    title, summary, task_location, due_date, start_date, end_date, preferred_helper_name
  ) values (
    v_owner_id, v_owner_name, btrim(p_description), p_budget_paise, p_schedule, p_category,
    btrim(p_title), btrim(p_summary), nullif(btrim(p_task_location), ''),
    p_due_date, p_start_date, p_end_date, nullif(btrim(p_preferred_helper_name), '')
  ) returning * into v_task;

  insert into public.task_payments (task_id, owner_id, amount_paise, mode, status)
  values (v_task.id, v_owner_id, 10000, 'demo', 'succeeded');

  return v_task;
end;
$$;

revoke all on function public.create_demo_paid_task_v3(text, bigint, text, text, text, text, text, date, date, date, text) from public;
grant execute on function public.create_demo_paid_task_v3(text, bigint, text, text, text, text, text, date, date, date, text) to authenticated;

drop function public.create_demo_paid_task_v2(text, bigint, text, text, date, date, date, text);

commit;

begin;

alter table public.profiles
  add column country_code text check (country_code ~ '^[A-Z]{2}$');

alter table public.tasks
  add column owner_country_code text check (owner_country_code ~ '^[A-Z]{2}$');

create function public.save_my_country(p_country_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sign in required';
  end if;
  if p_country_code is null or p_country_code !~ '^[A-Z]{2}$' then
    raise exception 'Invalid country code';
  end if;

  update public.profiles
    set country_code = p_country_code
    where id = v_user_id;

  update public.tasks
    set owner_country_code = p_country_code
    where owner_id = v_user_id
      and owner_country_code is distinct from p_country_code;
end;
$$;

revoke all on function public.save_my_country(text) from public;
grant execute on function public.save_my_country(text) to authenticated;

create function public.set_task_owner_country()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select country_code into new.owner_country_code
    from public.profiles
    where id = new.owner_id;
  return new;
end;
$$;

create trigger set_task_owner_country_before_insert
  before insert on public.tasks
  for each row execute function public.set_task_owner_country();

commit;

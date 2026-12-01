begin;

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.helper_profiles to authenticated;

commit;

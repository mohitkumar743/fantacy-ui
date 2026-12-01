begin;

create policy "Users can create draft helper profiles"
  on public.helper_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id and onboarding_status = 'draft');

create policy "Users can update draft helper profiles"
  on public.helper_profiles for update to authenticated
  using ((select auth.uid()) = user_id and onboarding_status = 'draft')
  with check ((select auth.uid()) = user_id and onboarding_status = 'draft');

commit;

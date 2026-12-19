-- 0002_owner_deletes.sql
-- Deleting a home page section or a travel video is for owners only, the same as deleting a
-- product, collection or article. Editors can still add, change, show/hide and reorder.
-- Safe to run more than once. Run it after 0001_content.sql.

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and role = 'owner');
$$;
grant execute on function public.is_owner() to authenticated, service_role;

-- Sections: replace the single "do everything" rule with one rule per kind of change.
drop policy if exists "admins write sections" on public.sections;
drop policy if exists "admins add sections" on public.sections;
drop policy if exists "admins change sections" on public.sections;
drop policy if exists "owners delete sections" on public.sections;
create policy "admins add sections" on public.sections
  for insert to authenticated with check (public.is_admin());
create policy "admins change sections" on public.sections
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "owners delete sections" on public.sections
  for delete to authenticated using (public.is_owner());

-- Travel videos: the same.
drop policy if exists "admins write videos" on public.travel_videos;
drop policy if exists "admins add videos" on public.travel_videos;
drop policy if exists "admins change videos" on public.travel_videos;
drop policy if exists "owners delete videos" on public.travel_videos;
create policy "admins add videos" on public.travel_videos
  for insert to authenticated with check (public.is_admin());
create policy "admins change videos" on public.travel_videos
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "owners delete videos" on public.travel_videos
  for delete to authenticated using (public.is_owner());

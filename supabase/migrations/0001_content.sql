-- Nomadica content admin: page sections, travel videos, admin users and image storage.
-- Run once in Supabase (SQL editor, or `supabase db push`). Safe to re-run.

-- Admin users -------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'editor' check (role in ('owner', 'editor')),
  created_at timestamptz not null default now()
);

-- True when the signed-in user is an admin. SECURITY DEFINER so policies can call it
-- without giving users read access to the admins table itself.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Page sections -----------------------------------------------------------------------
create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  page text not null default 'home',
  type text not null,
  position integer not null default 0,
  is_active boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index if not exists sections_page_position on public.sections (page, position);

-- Travel videos (the "Travel shorts" page) ----------------------------------------------
create table if not exists public.travel_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  youtube_url text not null,
  channel_name text not null default 'Nomadica',
  position integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index if not exists travel_videos_position on public.travel_videos (position);

-- Table access for the API roles (row-level security below still decides which rows). ------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.sections, public.travel_videos to anon, authenticated;
grant insert, update, delete on public.sections, public.travel_videos to authenticated;
grant select on public.admins to authenticated;
grant all on public.sections, public.travel_videos, public.admins to service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Row-level security: the public sees active rows only; admins can do everything. --------
alter table public.admins enable row level security;
alter table public.sections enable row level security;
alter table public.travel_videos enable row level security;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "public reads active sections" on public.sections;
create policy "public reads active sections" on public.sections
  for select using (is_active or public.is_admin());
drop policy if exists "admins write sections" on public.sections;
create policy "admins write sections" on public.sections
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public reads active videos" on public.travel_videos;
create policy "public reads active videos" on public.travel_videos
  for select using (is_active or public.is_admin());
drop policy if exists "admins write videos" on public.travel_videos;
create policy "admins write videos" on public.travel_videos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Image storage: public to read, admins to upload. 5 MB, images only. --------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins upload site media" on storage.objects;
create policy "admins upload site media" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-media' and public.is_admin());
drop policy if exists "admins change site media" on storage.objects;
create policy "admins change site media" on storage.objects
  for update to authenticated using (bucket_id = 'site-media' and public.is_admin());
drop policy if exists "admins delete site media" on storage.objects;
create policy "admins delete site media" on storage.objects
  for delete to authenticated using (bucket_id = 'site-media' and public.is_admin());

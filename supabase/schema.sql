-- yrll: project sync. Run once in Supabase → SQL Editor. Safe to run again.

-- One row per project. `data` is the whole project JSON; deleted projects stay as a
-- tombstone (deleted = true, data = null) so other devices learn about the delete.
create table if not exists public.projects (
  user_id    uuid    not null default auth.uid() references auth.users on delete cascade,
  id         text    not null,
  data       jsonb,
  updated_at bigint  not null,          -- ms since epoch, from the device that saved it
  deleted    boolean not null default false,
  primary key (user_id, id)
);
alter table public.projects enable row level security;

drop policy if exists "own projects" on public.projects;
create policy "own projects" on public.projects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Photos and videos: private bucket, files at <user id>/<blob id>.
insert into storage.buckets (id, name, public) values ('media', 'media', false)
on conflict (id) do nothing;

drop policy if exists "own media read" on storage.objects;
drop policy if exists "own media upload" on storage.objects;
drop policy if exists "own media delete" on storage.objects;
create policy "own media read" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own media upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

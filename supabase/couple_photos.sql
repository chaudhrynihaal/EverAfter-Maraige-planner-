-- The two partners' profile photos — Supabase schema.
-- Run once in the Supabase SQL editor, after collaboration.sql (this file
-- uses is_wedding_member from it). Idempotent, so re-running it is safe.
--
-- Unlike the guest buckets (public-read, secret-checked writes), this one is
-- private: these are the couple's own faces, shown only inside the app, so
-- every read goes through a short-lived signed URL and only the wedding's
-- signed-in members can read or write. Objects live under
-- "<wedding_id>/partner<1|2>-<timestamp>.<ext>" (services/couplePhotos.ts),
-- so the first folder of the path names the wedding.

insert into storage.buckets (id, name, public)
values ('couple-photos', 'couple-photos', false)
on conflict (id) do update set public = false;

drop policy if exists "couple photos are readable by the wedding's members" on storage.objects;
create policy "couple photos are readable by the wedding's members"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'couple-photos' and public.is_wedding_member((storage.foldername(name))[1]));

drop policy if exists "couple photos are uploadable by the wedding's members" on storage.objects;
create policy "couple photos are uploadable by the wedding's members"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'couple-photos' and public.is_wedding_member((storage.foldername(name))[1]));

drop policy if exists "couple photos are replaceable by the wedding's members" on storage.objects;
create policy "couple photos are replaceable by the wedding's members"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'couple-photos' and public.is_wedding_member((storage.foldername(name))[1]))
  with check (bucket_id = 'couple-photos' and public.is_wedding_member((storage.foldername(name))[1]));

drop policy if exists "couple photos are deletable by the wedding's members" on storage.objects;
create policy "couple photos are deletable by the wedding's members"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'couple-photos' and public.is_wedding_member((storage.foldername(name))[1]));

-- Vehicle photos (#19): sellers upload shots of the car so buyers can see its real
-- condition. Informational only — nothing here is analysed by AI.
--
-- The bucket is public: listings are already publicly readable, so photo URLs can be
-- stored on vehicles.photo_urls and rendered by buyer pages (#27/#29/#30) with no
-- signing step and no expiry.
--
-- Object paths are `<seller-id>/<vehicle-id>/<random>.jpg`. The leading folder is the
-- owner's uid, which is what the write policies check — a seller can only write under
-- their own folder, so nobody can overwrite or delete someone else's photos.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-photos',
  'vehicle-photos',
  true,
  5242880, -- 5 MiB; the client downscales to ~1600px first, which lands well under this
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Idempotent: these names are ours, and re-running the migration should reconcile them.
drop policy if exists "vehicle photos are publicly readable" on storage.objects;
drop policy if exists "sellers can upload their own vehicle photos" on storage.objects;
drop policy if exists "sellers can replace their own vehicle photos" on storage.objects;
drop policy if exists "sellers can delete their own vehicle photos" on storage.objects;

create policy "vehicle photos are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'vehicle-photos');

create policy "sellers can upload their own vehicle photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "sellers can replace their own vehicle photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "sellers can delete their own vehicle photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'vehicle-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- RLS checks for the vehicle-photos bucket (#19). Run with `npm run test:rls`.
--
-- Cast:  dana = seller who owns the photos     eli = another signed-in user
--        anon = signed-out visitor (a buyer browsing listings)

insert into auth.users (id, email) values
  ('d1900000-0000-0000-0000-000000000001', 'dana.photos@example.com'),
  ('e1900000-0000-0000-0000-000000000002', 'eli.photos@example.com');

-- A second bucket, to prove the policies are scoped to vehicle-photos and don't
-- hand sellers write access to storage at large.
insert into storage.buckets (id, name, public) values ('other-bucket', 'other-bucket', false)
on conflict (id) do nothing;

insert into storage.objects (bucket_id, name, owner) values
  ('vehicle-photos', 'd1900000-0000-0000-0000-000000000001/veh-1/front.jpg',
   'd1900000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- Public read: buyers see photos without signing in
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as(null);
select rls_test.expect_count('signed-out visitor can read vehicle photos', $q$
  select count(*)::int from storage.objects where bucket_id = 'vehicle-photos' $q$, 1);
select rls_test.expect_count('public read does not leak other buckets', $q$
  select count(*)::int from storage.objects where bucket_id = 'other-bucket' $q$, 0);
select rls_test.expect_error('signed-out visitor cannot upload photos', $q$
  insert into storage.objects (bucket_id, name) values
    ('vehicle-photos', 'anon/veh-1/sneaky.jpg') $q$);
rollback;

-- ---------------------------------------------------------------------------
-- Sellers write only inside their own folder
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('d1900000-0000-0000-0000-000000000001');
select rls_test.expect_ok('seller can upload under their own uid folder', $q$
  insert into storage.objects (bucket_id, name) values
    ('vehicle-photos', 'd1900000-0000-0000-0000-000000000001/veh-1/rear.jpg') $q$);
select rls_test.expect_error('seller cannot upload into someone else''s folder', $q$
  insert into storage.objects (bucket_id, name) values
    ('vehicle-photos', 'e1900000-0000-0000-0000-000000000002/veh-9/stolen.jpg') $q$);
select rls_test.expect_error('seller cannot upload to the bucket root', $q$
  insert into storage.objects (bucket_id, name) values
    ('vehicle-photos', 'loose.jpg') $q$);
select rls_test.expect_error('the policies do not grant writes to other buckets', $q$
  insert into storage.objects (bucket_id, name) values
    ('other-bucket', 'd1900000-0000-0000-0000-000000000001/veh-1/elsewhere.jpg') $q$);
select rls_test.expect_ok('seller can delete their own photo', $q$
  delete from storage.objects
  where name = 'd1900000-0000-0000-0000-000000000001/veh-1/front.jpg' $q$);
select rls_test.expect_count('the delete actually removed it', $q$
  select count(*)::int from storage.objects
  where name = 'd1900000-0000-0000-0000-000000000001/veh-1/front.jpg' $q$, 0);
rollback;

-- ---------------------------------------------------------------------------
-- Another seller can't touch Dana's photos
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('e1900000-0000-0000-0000-000000000002');
-- RLS filters the rows rather than raising, so a cross-owner delete is a silent
-- no-op: assert the row survives instead of expecting an error.
select rls_test.expect_ok('another seller''s delete is filtered out, not an error', $q$
  delete from storage.objects
  where name = 'd1900000-0000-0000-0000-000000000001/veh-1/front.jpg' $q$);
select rls_test.expect_count('Dana''s photo survives someone else''s delete', $q$
  select count(*)::int from storage.objects
  where name = 'd1900000-0000-0000-0000-000000000001/veh-1/front.jpg' $q$, 1);
select rls_test.expect_count('another seller''s rename is filtered out', $q$
  with moved as (
    update storage.objects set name = 'e1900000-0000-0000-0000-000000000002/veh-9/mine.jpg'
    where name = 'd1900000-0000-0000-0000-000000000001/veh-1/front.jpg'
    returning 1
  ) select count(*)::int from moved $q$, 0);
rollback;

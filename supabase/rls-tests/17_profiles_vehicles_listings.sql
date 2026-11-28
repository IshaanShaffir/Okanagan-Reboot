-- RLS checks for profiles, vehicles and listings (#17). Run with `npm run test:rls`.
--
-- Cast:  dana = seller        eli = another signed-in user        anon = signed-out visitor

-- ---------------------------------------------------------------------------
-- Sign-up trigger creates profiles
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('d1700000-0000-0000-0000-000000000001', 'dana@example.com',
   '{"display_name": "Dana''s Salvage"}'),
  ('e1700000-0000-0000-0000-000000000002', 'eli@example.com', '{}');

select rls_test.expect_count('sign-up creates a profile with the metadata display name', $q$
  select count(*)::int from profiles
  where id = 'd1700000-0000-0000-0000-000000000001'
    and display_name = 'Dana''s Salvage' and email = 'dana@example.com' $q$, 1);
select rls_test.expect_count('sign-up without a name falls back to the email local part', $q$
  select count(*)::int from profiles
  where id = 'e1700000-0000-0000-0000-000000000002' and display_name = 'eli' $q$, 1);

update profiles set phone = '250-555-0101' where id = 'd1700000-0000-0000-0000-000000000001';

-- ---------------------------------------------------------------------------
-- profiles: public columns readable, contact info private
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as(null);
select rls_test.expect_count('signed-out visitor can read public profile fields', $q$
  select count(*)::int from (select id, display_name, city_id, is_business, business_name
  from profiles where id = 'd1700000-0000-0000-0000-000000000001') p $q$, 1);
select rls_test.expect_error('signed-out visitor cannot read phone',
  'select phone from profiles');
select rls_test.expect_error('signed-out visitor cannot call get_my_profile',
  'select * from get_my_profile()');
rollback;

begin;
select rls_test.act_as('e1700000-0000-0000-0000-000000000002');
select rls_test.expect_error('signed-in user cannot read other people''s email',
  'select email from profiles');
select rls_test.expect_error('select * on profiles is refused (list columns instead)',
  'select * from profiles');
select rls_test.expect_count('get_my_profile returns only your own row', $q$
  select count(*)::int from get_my_profile() where email = 'eli@example.com' $q$, 1);
select rls_test.expect_count('get_my_profile never returns anyone else', $q$
  select count(*)::int from get_my_profile()
  where id <> 'e1700000-0000-0000-0000-000000000002' $q$, 0);
select rls_test.expect_count('user cannot update someone else''s profile', $q$
  with u as (update profiles set display_name = 'hacked'
             where id = 'd1700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from u $q$, 0);
rollback;

begin;
select rls_test.act_as('d1700000-0000-0000-0000-000000000001');
select rls_test.expect_count('owner can read their own phone via get_my_profile', $q$
  select count(*)::int from get_my_profile() where phone = '250-555-0101' $q$, 1);
select rls_test.expect_count('owner can update their own profile', $q$
  with u as (update profiles set display_name = 'Dana''s Auto Salvage', is_business = true,
             business_name = 'Dana''s Auto Salvage Ltd.'
             where id = 'd1700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from u $q$, 1);
select rls_test.expect_error('owner cannot change their profile id', $q$
  update profiles set id = gen_random_uuid() where id = 'd1700000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('owner cannot set updated_at directly', $q$
  update profiles set updated_at = now() - interval '1 year'
  where id = 'd1700000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('users cannot insert profiles directly', $q$
  insert into profiles (id, display_name) values (gen_random_uuid(), 'ghost') $q$);
select rls_test.expect_error('users cannot delete profiles', $q$
  delete from profiles where id = 'd1700000-0000-0000-0000-000000000001' $q$);
commit;

select rls_test.expect_count('updating a profile bumps updated_at', $q$
  select count(*)::int from profiles
  where id = 'd1700000-0000-0000-0000-000000000001' and updated_at > created_at $q$, 1);

-- ---------------------------------------------------------------------------
-- vehicles: owner only
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('d1700000-0000-0000-0000-000000000001');
select rls_test.expect_ok('seller can add a vehicle', $q$
  insert into vehicles (id, seller_id, vin, year, make, model) values
  ('f1700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-000000000001',
   '19XFB2F59FE000001', 2015, 'HONDA', 'Civic') $q$);
select rls_test.expect_error('seller cannot add a vehicle for someone else', $q$
  insert into vehicles (seller_id, vin) values
  ('e1700000-0000-0000-0000-000000000002', '1HGCM82633A004352') $q$);
commit;

begin;
select rls_test.act_as('e1700000-0000-0000-0000-000000000002');
select rls_test.expect_ok('another user can add their own vehicle', $q$
  insert into vehicles (id, seller_id, vin) values
  ('f1700000-0000-0000-0000-000000000002', 'e1700000-0000-0000-0000-000000000002',
   '1HGCM82633A004352') $q$);
commit;

begin;
select rls_test.act_as('e1700000-0000-0000-0000-000000000002');
select rls_test.expect_count('user cannot see someone else''s vehicle', $q$
  select count(*)::int from vehicles where id = 'f1700000-0000-0000-0000-000000000001' $q$, 0);
select rls_test.expect_count('user cannot update someone else''s vehicle', $q$
  with u as (update vehicles set odometer_km = 1
             where id = 'f1700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from u $q$, 0);
select rls_test.expect_count('user cannot delete someone else''s vehicle', $q$
  with d as (delete from vehicles where id = 'f1700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from d $q$, 0);
rollback;

begin;
select rls_test.act_as('d1700000-0000-0000-0000-000000000001');
select rls_test.expect_count('owner sees only their own vehicle',
  'select count(*)::int from vehicles', 1);
select rls_test.expect_count('owner can update their vehicle', $q$
  with u as (update vehicles set odometer_km = 182000
             where id = 'f1700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from u $q$, 1);
select rls_test.expect_error('owner cannot hand their vehicle to someone else', $q$
  update vehicles set seller_id = 'e1700000-0000-0000-0000-000000000002'
  where id = 'f1700000-0000-0000-0000-000000000001' $q$);
rollback;

begin;
select rls_test.act_as(null);
select rls_test.expect_error('signed-out visitor cannot read vehicles',
  'select count(*) from vehicles');
rollback;

-- ---------------------------------------------------------------------------
-- listings: published/sold public, drafts private, owner-only writes
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('d1700000-0000-0000-0000-000000000001');
select rls_test.expect_ok('seller can publish a listing on their vehicle', $q$
  insert into listings (id, vehicle_id, seller_id, title, condition, price_cents, status) values
  ('11700000-0000-0000-0000-000000000001', 'f1700000-0000-0000-0000-000000000001',
   'd1700000-0000-0000-0000-000000000001', 'Headlight', 'used_good', 12000, 'published') $q$);
select rls_test.expect_ok('seller can save a draft listing', $q$
  insert into listings (id, vehicle_id, seller_id, title, condition, price_cents, status) values
  ('11700000-0000-0000-0000-000000000002', 'f1700000-0000-0000-0000-000000000001',
   'd1700000-0000-0000-0000-000000000001', 'Hood', 'used_fair', 15000, 'draft') $q$);
select rls_test.expect_ok('seller can add a listing to mark sold later', $q$
  insert into listings (id, vehicle_id, seller_id, title, condition, price_cents, status) values
  ('11700000-0000-0000-0000-000000000003', 'f1700000-0000-0000-0000-000000000001',
   'd1700000-0000-0000-0000-000000000001', 'Alternator', 'used_good', 8000, 'sold') $q$);
select rls_test.expect_error('seller cannot list a part on someone else''s vehicle', $q$
  insert into listings (vehicle_id, seller_id, title, condition, price_cents) values
  ('f1700000-0000-0000-0000-000000000002', 'd1700000-0000-0000-0000-000000000001',
   'Not mine', 'used_good', 100) $q$);
commit;

begin;
select rls_test.act_as('e1700000-0000-0000-0000-000000000002');
select rls_test.expect_error('user cannot create a listing as someone else', $q$
  insert into listings (vehicle_id, seller_id, title, condition, price_cents) values
  ('f1700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-000000000001',
   'Fake', 'used_good', 100) $q$);
select rls_test.expect_error('user cannot list on someone else''s vehicle as themselves', $q$
  insert into listings (vehicle_id, seller_id, title, condition, price_cents) values
  ('f1700000-0000-0000-0000-000000000001', 'e1700000-0000-0000-0000-000000000002',
   'Fake', 'used_good', 100) $q$);
select rls_test.expect_count('other users see published + sold listings, not drafts', $q$
  select count(*)::int from listings
  where seller_id = 'd1700000-0000-0000-0000-000000000001' $q$, 2);
select rls_test.expect_count('user cannot edit someone else''s listing', $q$
  with u as (update listings set price_cents = 1
             where id = '11700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from u $q$, 0);
select rls_test.expect_count('user cannot delete someone else''s listing', $q$
  with d as (delete from listings where id = '11700000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from d $q$, 0);
rollback;

begin;
select rls_test.act_as(null);
select rls_test.expect_count('signed-out visitor sees published + sold listings, not drafts', $q$
  select count(*)::int from listings
  where seller_id = 'd1700000-0000-0000-0000-000000000001' $q$, 2);
select rls_test.expect_count('signed-out visitor cannot see the draft', $q$
  select count(*)::int from listings where id = '11700000-0000-0000-0000-000000000002' $q$, 0);
select rls_test.expect_error('signed-out visitor cannot create listings', $q$
  insert into listings (vehicle_id, seller_id, title, condition, price_cents) values
  ('f1700000-0000-0000-0000-000000000001', 'd1700000-0000-0000-0000-000000000001',
   'Anon', 'used_good', 100) $q$);
rollback;

begin;
select rls_test.act_as('d1700000-0000-0000-0000-000000000001');
select rls_test.expect_count('owner sees all their listings including drafts', $q$
  select count(*)::int from listings
  where seller_id = 'd1700000-0000-0000-0000-000000000001' $q$, 3);
select rls_test.expect_count('owner can publish their draft', $q$
  with u as (update listings set status = 'published', price_cents = 14000
             where id = '11700000-0000-0000-0000-000000000002' returning 1)
  select count(*)::int from u $q$, 1);
select rls_test.expect_error('owner cannot move a listing onto someone else''s vehicle', $q$
  update listings set vehicle_id = 'f1700000-0000-0000-0000-000000000002'
  where id = '11700000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('owner cannot hand a listing to someone else', $q$
  update listings set seller_id = 'e1700000-0000-0000-0000-000000000002'
  where id = '11700000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_count('owner can delete their listing', $q$
  with d as (delete from listings where id = '11700000-0000-0000-0000-000000000003' returning 1)
  select count(*)::int from d $q$, 1);
rollback;

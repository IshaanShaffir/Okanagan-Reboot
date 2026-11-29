-- Listing detail page (#30): get_listing_vehicle() exposes the donor vehicle for a
-- visible listing without opening up the vehicles table. Run with `npm run test:rls`.
--
-- Cast:  sam = the seller      bea = a signed-in buyer      anon = signed-out visitor

insert into auth.users (id, email) values
  ('53000000-0000-0000-0000-000000000001', 'sam.detail@example.com'),
  ('b3000000-0000-0000-0000-000000000002', 'bea.detail@example.com');

begin;
select rls_test.act_as('53000000-0000-0000-0000-000000000001');
insert into vehicles (id, seller_id, vin, year, make, model, odometer_km) values
  ('f3000000-0000-0000-0000-000000000001',
   '53000000-0000-0000-0000-000000000001', 'DETAILVIN00000001', 2015, 'HONDA', 'Civic', 142000);
insert into listings (id, vehicle_id, seller_id, title, condition, price_cents, status, oem_part_number) values
  ('13000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001',
   '53000000-0000-0000-0000-000000000001', 'Alternator', 'used_good', 12000, 'published', '31100-R1A-A01'),
  ('13000000-0000-0000-0000-000000000002', 'f3000000-0000-0000-0000-000000000001',
   '53000000-0000-0000-0000-000000000001', 'Starter', 'used_good', 8000, 'draft', null),
  ('13000000-0000-0000-0000-000000000003', 'f3000000-0000-0000-0000-000000000001',
   '53000000-0000-0000-0000-000000000001', 'Radiator', 'used_fair', 6000, 'sold', null);
commit;

-- ---------------------------------------------------------------------------
-- Signed-out visitors and buyers see the donor vehicle of public listings
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as(null);
select rls_test.expect_count('anon gets the vehicle behind a published listing', $q$
  select count(*)::int from get_listing_vehicle('13000000-0000-0000-0000-000000000001')
  where make = 'HONDA' and model = 'Civic' and odometer_km = 142000 $q$, 1);
select rls_test.expect_count('anon gets the vehicle behind a sold listing', $q$
  select count(*)::int from get_listing_vehicle('13000000-0000-0000-0000-000000000003') $q$, 1);
select rls_test.expect_count('anon gets nothing for a draft', $q$
  select count(*)::int from get_listing_vehicle('13000000-0000-0000-0000-000000000002') $q$, 0);
select rls_test.expect_count('anon gets nothing for an unknown listing', $q$
  select count(*)::int from get_listing_vehicle('13000000-0000-0000-0000-00000000ffff') $q$, 0);
select rls_test.expect_count('anon can read the OEM part number', $q$
  select count(*)::int from listings
  where id = '13000000-0000-0000-0000-000000000001' and oem_part_number = '31100-R1A-A01' $q$, 1);
-- The function must not become a way round the owner-only vehicles table.
select rls_test.expect_error('anon still cannot read vehicles directly', $q$
  select count(*)::int from vehicles $q$);
rollback;

begin;
select rls_test.act_as('b3000000-0000-0000-0000-000000000002');
select rls_test.expect_count('a buyer gets nothing for someone else''s draft', $q$
  select count(*)::int from get_listing_vehicle('13000000-0000-0000-0000-000000000002') $q$, 0);
select rls_test.expect_count('a buyer still cannot read the vehicle (or its VIN) directly', $q$
  select count(*)::int from vehicles where vin = 'DETAILVIN00000001' $q$, 0);
rollback;

begin;
select rls_test.act_as('53000000-0000-0000-0000-000000000001');
select rls_test.expect_count('the seller can preview their own draft', $q$
  select count(*)::int from get_listing_vehicle('13000000-0000-0000-0000-000000000002') $q$, 1);
rollback;

-- ---------------------------------------------------------------------------
-- OEM part number constraint
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('53000000-0000-0000-0000-000000000001');
select rls_test.expect_error('an empty OEM part number is refused (use null)', $q$
  update listings set oem_part_number = ''
  where id = '13000000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('an absurdly long OEM part number is refused', $q$
  update listings set oem_part_number = repeat('X', 65)
  where id = '13000000-0000-0000-0000-000000000001' $q$);
rollback;

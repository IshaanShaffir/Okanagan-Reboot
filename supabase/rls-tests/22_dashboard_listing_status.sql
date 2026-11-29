-- The writes the seller dashboard makes (#22): editing a listing and moving it
-- between published / sold / draft. Run with `npm run test:rls`.
--
-- Cast:  dana = the listing's owner      eli = another signed-in seller
--        anon = signed-out visitor

insert into auth.users (id, email) values
  ('d2200000-0000-0000-0000-000000000001', 'dana.dash@example.com'),
  ('e2200000-0000-0000-0000-000000000002', 'eli.dash@example.com');

begin;
select rls_test.act_as('d2200000-0000-0000-0000-000000000001');
insert into vehicles (id, seller_id, vin) values
  ('f2200000-0000-0000-0000-000000000001',
   'd2200000-0000-0000-0000-000000000001', 'DASHVIN0000000001');
insert into listings (id, vehicle_id, seller_id, title, condition, price_cents, status) values
  ('12200000-0000-0000-0000-000000000001', 'f2200000-0000-0000-0000-000000000001',
   'd2200000-0000-0000-0000-000000000001', 'Alternator', 'used_good', 12000, 'published');
commit;

-- ---------------------------------------------------------------------------
-- The owner can do everything the dashboard offers
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('d2200000-0000-0000-0000-000000000001');

select rls_test.expect_ok('owner can mark a listing sold', $q$
  update listings set status = 'sold'
  where id = '12200000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_count('marking sold sticks', $q$
  select count(*)::int from listings
  where id = '12200000-0000-0000-0000-000000000001' and status = 'sold' $q$, 1);

select rls_test.expect_ok('owner can unpublish a listing', $q$
  update listings set status = 'draft'
  where id = '12200000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_ok('owner can publish it again', $q$
  update listings set status = 'published'
  where id = '12200000-0000-0000-0000-000000000001' $q$);

select rls_test.expect_ok('owner can edit price, condition and description', $q$
  update listings
  set price_cents = 9900, condition = 'used_fair', description = 'Pulled at 142,000 km'
  where id = '12200000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_count('the edit persisted', $q$
  select count(*)::int from listings
  where id = '12200000-0000-0000-0000-000000000001'
    and price_cents = 9900 and condition = 'used_fair' $q$, 1);

-- The dashboard's price parsing refuses negatives client-side; this is the DB
-- backstop behind it.
select rls_test.expect_error('a negative price is refused by the check constraint', $q$
  update listings set price_cents = -1
  where id = '12200000-0000-0000-0000-000000000001' $q$);
rollback;

-- ---------------------------------------------------------------------------
-- Another seller can't touch it
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('e2200000-0000-0000-0000-000000000002');

-- RLS filters the rows rather than raising, so assert nothing was updated.
select rls_test.expect_count('another seller cannot mark it sold', $q$
  with u as (
    update listings set status = 'sold'
    where id = '12200000-0000-0000-0000-000000000001' returning 1
  ) select count(*)::int from u $q$, 0);
select rls_test.expect_count('another seller cannot reprice it', $q$
  with u as (
    update listings set price_cents = 1
    where id = '12200000-0000-0000-0000-000000000001' returning 1
  ) select count(*)::int from u $q$, 0);
select rls_test.expect_count('another seller cannot claim it as their own', $q$
  with u as (
    update listings set seller_id = 'e2200000-0000-0000-0000-000000000002'
    where id = '12200000-0000-0000-0000-000000000001' returning 1
  ) select count(*)::int from u $q$, 0);
rollback;

-- ---------------------------------------------------------------------------
-- Signed out: read only
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as(null);
select rls_test.expect_error('signed-out visitor cannot change a listing status', $q$
  update listings set status = 'sold'
  where id = '12200000-0000-0000-0000-000000000001' $q$);
rollback;

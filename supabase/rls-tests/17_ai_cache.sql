-- ai_cache is server-only (#17). Run with `npm run test:rls`.

-- The harness runs seed.sql before these checks, and seed.sql now caches this VIN
-- as a demo vehicle (#26) — so the fixture has to be an upsert, not a bare insert.
insert into ai_cache (vin, decoded_json) values
  ('19XFB2F59FE000001', '{"make": "HONDA", "model": "Civic"}')
on conflict (vin) do update set decoded_json = excluded.decoded_json;

insert into auth.users (id, email) values
  ('a1710000-0000-0000-0000-000000000001', 'cachetest@example.com');

begin;
select rls_test.act_as(null);
select rls_test.expect_error('signed-out visitor cannot read ai_cache',
  'select count(*) from ai_cache');
select rls_test.expect_error('signed-out visitor cannot poison ai_cache', $q$
  insert into ai_cache (vin, parts_json) values ('1HGCM82633A004352', '{"parts": []}') $q$);
select rls_test.expect_error('signed-out visitor cannot overwrite cached results', $q$
  update ai_cache set parts_json = '{"parts": []}' where vin = '19XFB2F59FE000001' $q$);
rollback;

begin;
select rls_test.act_as('a1710000-0000-0000-0000-000000000001');
select rls_test.expect_error('signed-in user cannot read ai_cache',
  'select count(*) from ai_cache');
select rls_test.expect_error('signed-in user cannot write ai_cache', $q$
  insert into ai_cache (vin, parts_json) values ('1HGCM82633A004352', '{"parts": []}') $q$);
select rls_test.expect_error('signed-in user cannot overwrite cached results', $q$
  update ai_cache set parts_json = '{"parts": []}' where vin = '19XFB2F59FE000001' $q$);
rollback;

-- The secret key (service_role) is what the API routes use.
begin;
set local role service_role;
select rls_test.expect_count('server (service_role) can read the cache',
  $q$select count(*)::int from ai_cache where vin = '19XFB2F59FE000001'$q$, 1);
select rls_test.expect_ok('server (service_role) can upsert parts into the cache', $q$
  insert into ai_cache (vin, parts_json) values ('19XFB2F59FE000001', '{"parts": []}')
  on conflict (vin) do update set parts_json = excluded.parts_json $q$);
select rls_test.expect_count('upserting parts keeps the cached decode', $q$
  select count(*)::int from ai_cache
  where vin = '19XFB2F59FE000001' and decoded_json is not null and parts_json is not null $q$, 1);
rollback;

-- Lock down ai_cache (#17).
--
-- 20261128210000_ai_cache_public_policy.sql let the anon role select, insert and update
-- any row. The anon (publishable) key ships to every browser, so anyone could overwrite
-- the cached VIN decode or AI parts suggestions for any VIN.
--
-- From here on, only server routes touch ai_cache, through the secret-key admin client
-- (src/lib/supabase/admin.ts), which bypasses RLS. RLS stays enabled with no policies,
-- and anon/authenticated lose all table privileges, so the browser can't read or write it.

drop policy if exists "ai_cache is publicly readable" on ai_cache;
drop policy if exists "ai_cache is publicly insertable" on ai_cache;
drop policy if exists "ai_cache is publicly updatable" on ai_cache;

revoke all on ai_cache from anon, authenticated;

-- The secret key runs as service_role. It bypasses RLS but still needs table privileges,
-- which some projects don't grant by default.
grant select, insert, update, delete on ai_cache to service_role;

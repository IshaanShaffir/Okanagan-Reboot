-- Cache valuations alongside the decode and parts list (#35).
--
-- Unlike those two, a valuation isn't a property of the VIN alone — it depends on
-- the odometer and damage in the request. So this column holds a small map of
-- input-key → valuation rather than a single result, and the route only reuses an
-- entry whose inputs match exactly. See src/lib/valuation/cache.ts.
--
-- ai_cache is server-only (20261129000000_lock_down_ai_cache.sql); a new column
-- inherits those privileges, so there's nothing further to grant.
alter table public.ai_cache add column if not exists valuation_json jsonb;

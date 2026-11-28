-- Missed in 20261128210000_ai_cache_public_policy.sql: an RLS policy only filters
-- *rows*, it doesn't grant the underlying table privilege. Local dev projects get
-- anon/authenticated granted on new tables by default; real hosted projects don't
-- (same reason part_categories needed its own explicit grant) — confirmed by
-- "permission denied for table ai_cache" against the real project despite the
-- policies already being pushed.
grant select, insert, update on public.ai_cache to anon, authenticated;

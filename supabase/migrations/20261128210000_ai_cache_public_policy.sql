-- ai_cache (#24) is a system-computed cache keyed by VIN, not user data tied to any
-- particular account — same reasoning #11 used for cities/part_categories, just for a
-- different reason (computed cache vs. shared reference data). Needs insert/update too
-- (not just select) since routes upsert decoded/parts JSON into it directly from the
-- anon-key server client, ahead of #17.

create policy "ai_cache is publicly readable"
  on ai_cache for select
  using (true);

create policy "ai_cache is publicly insertable"
  on ai_cache for insert
  with check (true);

create policy "ai_cache is publicly updatable"
  on ai_cache for update
  using (true)
  with check (true);

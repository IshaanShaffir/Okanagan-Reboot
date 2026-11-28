-- Seed data for local/dev databases. Runs after migrations on `supabase db reset`.
-- Re-runnable: upserts on the unique `name` column instead of failing on a second run.

insert into cities (name, lat, lng) values
  ('Kelowna', 49.8880, -119.4960),
  ('West Kelowna', 49.8622, -119.5958),
  ('Lake Country', 50.0633, -119.4178),
  ('Vernon', 50.2670, -119.2720),
  ('Penticton', 49.4991, -119.5937),
  ('Peachland', 49.7736, -119.7357)
on conflict (name) do update set
  lat = excluded.lat,
  lng = excluded.lng;

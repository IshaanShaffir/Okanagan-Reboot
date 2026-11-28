-- Enable RLS everywhere (#11), fail closed.
--
-- Per-row access policies for user data (profiles, vehicles, listings, conversations,
-- messages) are issue #17's job. Until #17 lands, the anon/authenticated client has
-- NO access to those tables — seeding and local testing must use the service role key,
-- which always bypasses RLS.
--
-- `cities` and `part_categories` are shared reference data, not user data, so they get
-- a public read policy right here rather than waiting on #17 — otherwise nothing in the
-- app (VIN entry's city picker, search's category matching, etc.) could even read them.

alter table profiles enable row level security;
alter table vehicles enable row level security;
alter table listings enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table ai_cache enable row level security;

alter table cities enable row level security;
alter table part_categories enable row level security;

create policy "cities are publicly readable"
  on cities for select
  using (true);

create policy "part categories are publicly readable"
  on part_categories for select
  using (true);

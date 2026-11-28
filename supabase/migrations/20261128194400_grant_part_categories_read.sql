-- Allow guests and authenticated users to read part categories.
-- Required for buyer search and AI part category mapping.
grant select on public.part_categories to anon, authenticated;
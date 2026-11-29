-- Listing detail page (#30).
--
-- 1. listings.oem_part_number: optional, so a buyer can match the part against their
--    own car before driving out. Covered by the existing table-level grants on listings.
--
-- 2. get_listing_vehicle(listing_id): the "Removed from" block. vehicles is owner-only
--    (#17) so its VIN never leaks, which means buyers can't read the donor vehicle
--    directly. This returns the buyer-useful columns (no VIN, no seller_id, no exact
--    location) for a listing the caller can already see: published or sold, or
--    their own draft. Same visibility rule as the listings select policy.

alter table listings
  add column oem_part_number text
    check (oem_part_number is null or char_length(oem_part_number) between 1 and 64);

create or replace function public.get_listing_vehicle(p_listing_id uuid)
returns table (
  year int,
  make text,
  model text,
  "trim" text,
  engine text,
  transmission text,
  body text,
  odometer_km int,
  photo_urls text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.year, v.make, v.model, v."trim", v.engine, v.transmission, v.body,
         v.odometer_km, v.photo_urls
  from public.listings l
  join public.vehicles v on v.id = l.vehicle_id
  where l.id = p_listing_id
    and (l.status in ('published', 'sold') or l.seller_id = (select auth.uid()))
$$;

revoke all on function public.get_listing_vehicle(uuid) from public;
grant execute on function public.get_listing_vehicle(uuid) to anon, authenticated;

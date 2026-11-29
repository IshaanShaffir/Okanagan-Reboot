-- Environmental impact stat (#39): the landing page's site-wide kg figures.
--
-- Weight per listing = its category's avg_weight_kg. Sold parts count as kept out of the
-- scrapyard; published parts as available for reuse. Summed in SQL so the landing page
-- doesn't pull every listing just to add up two numbers.
--
-- Security invoker: published and sold listings are already readable by anyone under the
-- listings select policy, so the caller's own access is enough.

create or replace function public.marketplace_impact()
returns table (
  saved_kg numeric,
  sold_count bigint,
  listed_kg numeric,
  listed_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(c.avg_weight_kg) filter (where l.status = 'sold'), 0),
    count(*) filter (where l.status = 'sold'),
    coalesce(sum(c.avg_weight_kg) filter (where l.status = 'published'), 0),
    count(*) filter (where l.status = 'published')
  from public.listings l
  left join public.part_categories c on c.id = l.category_id
  where l.status in ('published', 'sold')
$$;

revoke all on function public.marketplace_impact() from public;
grant execute on function public.marketplace_impact() to anon, authenticated;

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fitVehicleLabel, type FitFields } from "./landing";

// Every landing query reads published listings only, which RLS already makes public.

const LISTING_COLUMNS =
  "id, vehicle_id, title, price_cents, lat, lng, fit_make, fit_model, fit_year_min, fit_year_max, city:cities(name), category:part_categories(name)";

type Row = FitFields & {
  id: string;
  vehicle_id: string | null;
  title: string;
  price_cents: number;
  lat: number | null;
  lng: number | null;
  // To-one embeds; supabase-js types them as arrays without generated DB types.
  city: { name: string } | null;
  category: { name: string } | null;
};

export interface LandingListing {
  id: string;
  title: string;
  priceCents: number;
  vehicle: string | null;
  cityName: string | null;
  categoryName: string | null;
  lat: number | null;
  lng: number | null;
}

function toLandingListing(row: Row): LandingListing {
  return {
    id: row.id,
    title: row.title,
    priceCents: row.price_cents,
    vehicle: fitVehicleLabel(row),
    cityName: row.city?.name ?? null,
    categoryName: row.category?.name ?? null,
    lat: row.lat,
    lng: row.lng,
  };
}

async function select(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
  what: string
): Promise<Row[]> {
  const { data, error } = await query;
  // The landing page is a showcase: a failed section is logged and left out, not fatal.
  if (error) console.error(`Failed to load ${what}`, error);
  return (data ?? []) as Row[];
}

export async function loadRecentListings(supabase: SupabaseClient, limit = 5): Promise<LandingListing[]> {
  // Several parts of one car are usually published together; over-fetch, then keep one
  // per vehicle so the strip shows a spread of cars rather than one car's doors.
  const rows = await select(
    supabase
      .from("listings")
      .select(LISTING_COLUMNS)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(limit * 12),
    "recent listings"
  );
  const seen = new Set<string>();
  const picked: Row[] = [];
  for (const row of rows) {
    const key = row.vehicle_id ?? row.id;
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(row);
    if (picked.length === limit) break;
  }
  return picked.map(toLandingListing);
}

/** Every located, published listing in one category, for the "search locally" map. */
export async function loadCategoryListings(supabase: SupabaseClient, category: string): Promise<LandingListing[]> {
  const rows = await select(
    supabase
      .from("listings")
      .select(LISTING_COLUMNS.replace("category:part_categories(name)", "category:part_categories!inner(name)"))
      .eq("status", "published")
      .eq("category.name", category)
      .not("lat", "is", null)
      .not("lng", "is", null)
      .limit(200),
    `${category} listings`
  );
  return rows.map(toLandingListing);
}

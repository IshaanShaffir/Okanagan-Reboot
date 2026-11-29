import "server-only";
import { getCurrentProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { CityRow } from "./search";

// What the "Near" dropdown needs on both the landing page and /search: every city, and
// the signed-in buyer's own city so it can be the default.
export async function loadSearchCities(): Promise<{
  cities: CityRow[];
  profileCityId: string | null;
}> {
  const supabase = await createClient();
  const [{ data, error }, profile] = await Promise.all([
    supabase.from("cities").select("id, name, lat, lng").order("name"),
    getCurrentProfile(),
  ]);
  if (error) console.error("Failed to load cities", error);

  return { cities: (data ?? []) as CityRow[], profileCityId: profile?.city_id ?? null };
}

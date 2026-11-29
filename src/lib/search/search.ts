import type { SupabaseClient } from "@supabase/supabase-js";
import type { FitmentStatus } from "@/components/fitment-badge";
import type { ListingCardData } from "@/components/listing-card";
import { distanceKm, type LatLng } from "../geo/distance";
import { getFitmentStatus, type SearchVehicle } from "./fitment";
import { matchCategory, type CategoryMatch, type CategoryOption } from "./match-category";

// ---------------------------------------------------------------------------
// URL ⇄ search criteria
// ---------------------------------------------------------------------------

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface SearchFormValues {
  year: string;
  make: string;
  model: string;
  part: string;
}

export interface SearchCriteria extends SearchVehicle {
  part: string;
}

export interface ParsedSearch {
  values: SearchFormValues;
  // Null until the form has been submitted with every field valid.
  criteria: SearchCriteria | null;
  errors: string[];
  // The "Near" city: null when the URL doesn't say (use the profile city), "" when the
  // buyer picked "Anywhere", otherwise a city name.
  city: string | null;
}

export const MIN_YEAR = 1950;
export const MAX_YEAR = new Date().getFullYear() + 1;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function parseSearchParams(raw: RawSearchParams): ParsedSearch {
  const values: SearchFormValues = {
    year: first(raw.year),
    make: first(raw.make),
    model: first(raw.model),
    part: first(raw.part),
  };

  const city = raw.city === undefined ? null : first(raw.city);

  // City alone isn't a search, so it doesn't trigger the "enter a year" errors.
  const submitted = Object.values(values).some(Boolean);
  if (!submitted) return { values, criteria: null, errors: [], city };

  const errors: string[] = [];
  const year = Number(values.year);
  if (!/^\d{4}$/.test(values.year) || year < MIN_YEAR || year > MAX_YEAR) {
    errors.push(`Enter a year between ${MIN_YEAR} and ${MAX_YEAR}.`);
  }
  if (!values.make) errors.push("Enter your vehicle's make.");
  if (!values.model) errors.push("Enter your vehicle's model.");
  if (!values.part) errors.push("Enter the part you're looking for.");

  return {
    values,
    criteria: errors.length
      ? null
      : { year, make: values.make, model: values.model, part: values.part },
    errors,
    city,
  };
}

export interface CityRow {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/**
 * The city distances are measured from: the one picked in the form, else the buyer's
 * profile city. "Anywhere" (an empty pick) means no distances, even for a signed-in
 * buyer; an unknown name falls back to the profile city.
 */
export function resolveOriginCity(
  cities: CityRow[],
  requested: string | null,
  profileCityId: string | null,
): CityRow | null {
  if (requested === "") return null;
  if (requested) {
    const picked = cities.find((c) => c.name.toLowerCase() === requested.toLowerCase());
    if (picked) return picked;
  }
  return cities.find((c) => c.id === profileCityId) ?? null;
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export interface ListingRow {
  id: string;
  title: string;
  price_cents: number;
  condition: string;
  image_url: string | null;
  fit_make: string | null;
  fit_model: string | null;
  fit_year_min: number | null;
  fit_year_max: number | null;
  lat: number | null;
  lng: number | null;
  ai_suggested: boolean;
  created_at: string;
  cities: { name: string } | null;
  profiles: {
    display_name: string | null;
    is_business: boolean;
    business_name: string | null;
  } | null;
}

export interface SearchResult {
  listing: ListingCardData;
  fitment: FitmentStatus;
}

const FITMENT_RANK: Record<FitmentStatus, number> = {
  likely_compatible: 0,
  check_fitment: 1,
};

// Likely-compatible first, then nearest (when we know where the buyer is), then newest.
// #28 replaces the distance tie-break with an explicit sort and radius filter.
export function buildResults(
  rows: ListingRow[],
  vehicle: SearchVehicle,
  origin: LatLng | null,
): SearchResult[] {
  return rows
    .map((row) => {
      const fitment = getFitmentStatus(
        {
          fitMake: row.fit_make,
          fitModel: row.fit_model,
          fitYearMin: row.fit_year_min,
          fitYearMax: row.fit_year_max,
        },
        vehicle,
      );
      if (!fitment) return null;

      const seller = row.profiles;
      const listing: ListingCardData = {
        id: row.id,
        title: row.title,
        price: row.price_cents / 100,
        condition: row.condition,
        imageUrl: row.image_url,
        fitMake: row.fit_make,
        fitModel: row.fit_model,
        fitYearMin: row.fit_year_min,
        fitYearMax: row.fit_year_max,
        cityName: row.cities?.name ?? null,
        distanceKm:
          origin && row.lat !== null && row.lng !== null
            ? distanceKm(origin, { lat: row.lat, lng: row.lng })
            : null,
        sellerName:
          (seller?.is_business && seller.business_name?.trim()) ||
          seller?.display_name?.trim() ||
          null,
        isBusiness: seller?.is_business ?? false,
        aiSuggested: row.ai_suggested,
      };
      return { listing, fitment, createdAt: row.created_at };
    })
    .filter((r): r is SearchResult & { createdAt: string } => r !== null)
    .sort(
      (a, b) =>
        FITMENT_RANK[a.fitment] - FITMENT_RANK[b.fitment] ||
        (a.listing.distanceKm ?? Infinity) - (b.listing.distanceKm ?? Infinity) ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .map(({ listing, fitment }) => ({ listing, fitment }));
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

const LISTING_COLUMNS = `
  id, title, price_cents, condition, image_url,
  fit_make, fit_model, fit_year_min, fit_year_max,
  lat, lng, ai_suggested, created_at,
  cities ( name ),
  profiles ( display_name, is_business, business_name )
`;

// Plenty for one category in a regional marketplace; make/model/year are filtered in
// code because they need normalising ("Chevy" = "CHEVROLET", "F150" = "F-150").
const MAX_CANDIDATES = 500;

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface SearchOutcome {
  match: CategoryMatch | null;
  results: SearchResult[];
}

export async function searchListings(
  supabase: SupabaseClient,
  criteria: SearchCriteria,
  origin: LatLng | null,
): Promise<SearchOutcome> {
  const { data: categories, error: categoriesError } = await supabase
    .from("part_categories")
    .select("id, name, synonyms");
  if (categoriesError) throw new Error(`Loading part categories: ${categoriesError.message}`);

  const match = matchCategory(criteria.part, (categories ?? []) as CategoryOption[]);

  let query = supabase
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("status", "published")
    .limit(MAX_CANDIDATES);
  // No category match (typo, unusual wording): fall back to a title search so the buyer
  // still gets something rather than an empty page.
  query = match
    ? query.in("category_id", match.categories.map((c) => c.id))
    : query.ilike("title", `%${escapeLike(criteria.part)}%`);

  const { data, error } = await query;
  if (error) throw new Error(`Searching listings: ${error.message}`);

  return {
    match,
    results: buildResults((data ?? []) as unknown as ListingRow[], criteria, origin),
  };
}

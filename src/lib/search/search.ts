import type { SupabaseClient } from "@supabase/supabase-js";
import type { FitmentStatus } from "@/components/fitment-badge";
import type { ListingCardData } from "@/components/listing-card";
import { distanceKm, type LatLng } from "../geo/distance";
import { getFitmentStatus, makeLikePattern, type SearchVehicle } from "./fitment";
import { matchCategory, type CategoryMatch, type CategoryOption } from "./match-category";

// ---------------------------------------------------------------------------
// URL ⇄ search criteria
// ---------------------------------------------------------------------------

export type RawSearchParams = Record<string, string | string[] | undefined>;

export type SearchCondition = "new" | "used_good" | "used_fair" | "for_parts";

export type SearchRadius = 25 | 50 | 100;

export interface SearchFormValues {
    year: string;
    make: string;
    model: string;
    part: string;
    city: string;
    radius: string;
    condition: string;
    minPrice: string;
    maxPrice: string;
}

export interface SearchCriteria extends SearchVehicle {
    /** Empty means every part for the vehicle ("browse all"). */
    part: string;
    city: string | null;
    radius: SearchRadius | null;
    condition: SearchCondition | null;
    minPriceCents: number | null;
    maxPriceCents: number | null;
}

export interface ParsedSearch {
    values: SearchFormValues;
    criteria: SearchCriteria | null;
    errors: string[];
    // Null uses the profile city; "" means Anywhere.
    city: string | null;
}

export const MIN_YEAR = 1950;
export const MAX_YEAR = new Date().getFullYear() + 1;

function first(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function parsePriceFilter(value: string): number | null {
    if (!value || !/^\d+(\.\d{1,2})?$/.test(value)) {
        return null;
    }

    const cents = Math.round(Number(value) * 100);

    if (!Number.isSafeInteger(cents) || cents > 2147483647) {
        return null;
    }

    return cents;
}

export function parseSearchParams(raw: RawSearchParams): ParsedSearch {
    const values: SearchFormValues = {
        year: first(raw.year),
        make: first(raw.make),
        model: first(raw.model),
        part: first(raw.part),
        city: first(raw.city),
        radius: first(raw.radius),
        condition: first(raw.condition),
        minPrice: first(raw.minPrice),
        maxPrice: first(raw.maxPrice),
    };

    const city = raw.city === undefined ? null : first(raw.city);

    // City alone isn't a search.
    const submitted = Object.entries(values).some(
        ([key, value]) => key !== "city" && Boolean(value),
    );

    if (!submitted) {
        return { values, criteria: null, errors: [], city };
    }

    const errors: string[] = [];
    // Year and part are optional: leaving the part out browses everything for the vehicle.
    const year = values.year ? Number(values.year) : null;

    if (
        year !== null &&
        (!/^\d{4}$/.test(values.year) || year < MIN_YEAR || year > MAX_YEAR)
    ) {
        errors.push(`Enter a year between ${MIN_YEAR} and ${MAX_YEAR}.`);
    }

    if (!values.make) errors.push("Enter your vehicle's make.");
    if (!values.model) errors.push("Enter your vehicle's model.");

    const radius = values.radius ? Number(values.radius) : null;

    if (radius !== null && ![25, 50, 100].includes(radius)) {
        errors.push("Select a valid search radius.");
    }

    const conditions: SearchCondition[] = [
        "new",
        "used_good",
        "used_fair",
        "for_parts",
    ];

    if (
        values.condition &&
        !conditions.includes(values.condition as SearchCondition)
    ) {
        errors.push("Select a valid condition.");
    }

    const minPriceCents = parsePriceFilter(values.minPrice);
    const maxPriceCents = parsePriceFilter(values.maxPrice);

    if (values.minPrice && minPriceCents === null) {
        errors.push("Enter a valid minimum price.");
    }

    if (values.maxPrice && maxPriceCents === null) {
        errors.push("Enter a valid maximum price.");
    }

    if (
        minPriceCents !== null &&
        maxPriceCents !== null &&
        minPriceCents > maxPriceCents
    ) {
        errors.push("Minimum price cannot exceed maximum price.");
    }

    return {
        values,
        criteria: errors.length
            ? null
            : {
                year,
                make: values.make,
                model: values.model,
                part: values.part,
                city: values.city || null,
                radius: radius as SearchRadius | null,
                condition: (values.condition || null) as SearchCondition | null,
                minPriceCents,
                maxPriceCents,
            },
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
 * Distances are measured from the selected city or the buyer's profile city.
 * "Anywhere" means no distances, even for a signed-in buyer.
 * An unknown name falls back to the profile city.
 */
export function resolveOriginCity(
    cities: CityRow[],
    requested: string | null,
    profileCityId: string | null,
): CityRow | null {
    if (requested === "") return null;

    if (requested) {
        const picked = cities.find(
            (c) => c.name.toLowerCase() === requested.toLowerCase(),
        );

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
    part_categories: { name: string } | null;
    profiles: {
        display_name: string | null;
        is_business: boolean;
        business_name: string | null;
    } | null;
}

export interface SearchResult {
    listing: ListingCardData;
    fitment: FitmentStatus;
    /** Where to pin it on the map (#29); null when the listing has no location. */
    point: LatLng | null;
    categoryName: string | null;
}

const FITMENT_RANK: Record<FitmentStatus, number> = {
    likely_compatible: 0,
    check_fitment: 1,
};

// Filter by radius, then sort by distance, fitment and creation date.
// Distances are straight-line distances, not driving distances.
export function buildResults(
    rows: ListingRow[],
    vehicle: SearchVehicle,
    origin: LatLng | null,
    radius: SearchRadius | null = null,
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
                        ? distanceKm(origin, {
                            lat: row.lat,
                            lng: row.lng,
                        })
                        : null,
                sellerName:
                    (seller?.is_business && seller.business_name?.trim()) ||
                    seller?.display_name?.trim() ||
                    null,
                isBusiness: seller?.is_business ?? false,
                aiSuggested: row.ai_suggested,
            };

            return {
                listing,
                fitment,
                point:
                    row.lat !== null && row.lng !== null
                        ? { lat: row.lat, lng: row.lng }
                        : null,
                categoryName: row.part_categories?.name ?? null,
                createdAt: row.created_at,
            };
        })
        .filter(
            (r): r is SearchResult & { createdAt: string } => r !== null,
        )
        .filter(
            (r) =>
                radius === null ||
                (
                    r.listing.distanceKm != null &&
                    r.listing.distanceKm <= radius
                ),
        )
        .sort(
            (a, b) =>
                (a.listing.distanceKm ?? Infinity) -
                    (b.listing.distanceKm ?? Infinity) ||
                FITMENT_RANK[a.fitment] - FITMENT_RANK[b.fitment] ||
                b.createdAt.localeCompare(a.createdAt),
        )
        .map(({ listing, fitment, point, categoryName }) => ({
            listing,
            fitment,
            point,
            categoryName,
        }));
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

const LISTING_COLUMNS = `
    id, title, price_cents, condition, image_url,
    fit_make, fit_model, fit_year_min, fit_year_max,
    lat, lng, ai_suggested, created_at,
    cities ( name ),
    part_categories ( name ),
    profiles ( display_name, is_business, business_name )
`;

// Make/model/year are filtered in code because they need normalising.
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
    let match: CategoryMatch | null = null;

    if (criteria.part) {
        const { data: categories, error: categoriesError } = await supabase
            .from("part_categories")
            .select("id, name, synonyms");

        if (categoriesError) {
            throw new Error(`Loading part categories: ${categoriesError.message}`);
        }

        match = matchCategory(
            criteria.part,
            (categories ?? []) as CategoryOption[],
        );
    }

    // The make prefilter keeps "browse all" under the candidate cap; the exact
    // make/model/year check happens in buildResults.
    let query = supabase
        .from("listings")
        .select(LISTING_COLUMNS)
        .eq("status", "published")
        .ilike("fit_make", makeLikePattern(criteria.make))
        .limit(MAX_CANDIDATES);

    if (criteria.part) {
        // Fall back to a title search when no category matches.
        query = match
            ? query.in("category_id", match.categories.map((c) => c.id))
            : query.ilike("title", `%${escapeLike(criteria.part)}%`);
    }

    if (criteria.condition !== null) {
        query = query.eq("condition", criteria.condition);
    }

    if (criteria.minPriceCents !== null) {
        query = query.gte("price_cents", criteria.minPriceCents);
    }

    if (criteria.maxPriceCents !== null) {
        query = query.lte("price_cents", criteria.maxPriceCents);
    }

    const { data, error } = await query;

    if (error) {
        throw new Error(`Searching listings: ${error.message}`);
    }

    return {
        match,
        results: buildResults(
            (data ?? []) as unknown as ListingRow[],
            criteria,
            origin,
            criteria.radius,
        ),
    };
}
export interface CategoryCount {
    name: string;
    count: number;
}

/** Part categories among the results, most listings first, for the "browse all" chips. */
export function countCategories(results: SearchResult[]): CategoryCount[] {
    const counts = new Map<string, number>();
    for (const { categoryName } of results) {
        if (categoryName) counts.set(categoryName, (counts.get(categoryName) ?? 0) + 1);
    }
    return [...counts]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** "2015 Honda Civic", or "Honda Civic" when browsing without a year. */
export function vehicleLabel(vehicle: SearchVehicle): string {
    return [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ");
}

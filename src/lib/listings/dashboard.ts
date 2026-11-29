// Shapes and pure helpers behind the seller dashboard (#22). Everything here is
// framework-free so it can be unit tested without a browser or a database.

/** Matches the DB `listing_status` enum. */
export type ListingStatus = "draft" | "published" | "sold";

/** Matches the DB `listing_condition` enum. */
export type ListingCondition = "new" | "used_good" | "used_fair" | "for_parts";

export interface DashboardListing {
  id: string;
  vehicleId: string;
  title: string;
  description: string | null;
  priceCents: number;
  condition: ListingCondition;
  status: ListingStatus;
  aiSuggested: boolean;
  /** Photo of the part itself (listings.image_url). */
  imageUrl?: string | null;
  /** The category's average weight, for the kg-saved stat; null when unknown. */
  weightKg: number | null;
}

export interface DashboardVehicle {
  id: string;
  vin: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  odometerKm: number | null;
  cityName: string | null;
  photoUrl: string | null;
}

export interface VehicleWithListings {
  vehicle: DashboardVehicle;
  listings: DashboardListing[];
  summary: ListingSummary;
}

export interface ListingSummary {
  total: number;
  published: number;
  sold: number;
  draft: number;
  /** Published only — drafts aren't on sale and sold money is already banked. */
  publishedValueCents: number;
}

/** `price_cents` is an int4 column, so this is the ceiling the DB will accept. */
export const MAX_PRICE_CENTS = 2147483647;

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

export function summariseListings(listings: DashboardListing[]): ListingSummary {
  return listings.reduce<ListingSummary>(
    (summary, listing) => {
      summary.total += 1;
      summary[listing.status] += 1;
      if (listing.status === "published") {
        summary.publishedValueCents += listing.priceCents;
      }
      return summary;
    },
    { total: 0, published: 0, sold: 0, draft: 0, publishedValueCents: 0 }
  );
}

/**
 * Attach each listing to its vehicle. Vehicle order is preserved (the query
 * orders it), and a vehicle with nothing listed yet still comes back — that's the
 * case the dashboard most needs to surface, since it's a prompt to go list parts.
 */
export function groupListingsByVehicle(
  vehicles: DashboardVehicle[],
  listings: DashboardListing[]
): VehicleWithListings[] {
  const byVehicle = new Map<string, DashboardListing[]>(
    vehicles.map((vehicle) => [vehicle.id, []])
  );

  for (const listing of listings) {
    // A listing whose vehicle isn't in the list (deleted, or not ours) is skipped
    // rather than grouped under a vehicle we can't show.
    byVehicle.get(listing.vehicleId)?.push(listing);
  }

  return vehicles.map((vehicle) => {
    const vehicleListings = byVehicle.get(vehicle.id) ?? [];
    return {
      vehicle,
      listings: vehicleListings,
      summary: summariseListings(vehicleListings),
    };
  });
}

/** Dollars as typed by the seller → cents for the DB. */
export function parsePriceToCents(input: string): Validated<number> {
  const trimmed = input.trim().replace(/^\$/, "");

  if (trimmed === "") {
    return { ok: false, error: "Enter a price" };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, error: "Price must be a dollar amount, e.g. 120 or 120.50" };
  }

  // Scale via string digits rather than `* 100`, which lands on 12054.999… for
  // some values and rounds the seller's price somewhere they didn't choose.
  const [dollars, fraction = ""] = trimmed.split(".");
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));

  if (cents > MAX_PRICE_CENTS) {
    return { ok: false, error: "That price is too high" };
  }
  return { ok: true, value: cents };
}

/** Cents → the dollar string the edit form starts from. */
export function centsToPriceInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

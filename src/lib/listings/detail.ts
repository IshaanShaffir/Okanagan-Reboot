// Shapes and pure helpers behind the listing detail page (#30). Framework-free so it can
// be unit tested without a browser or a database.

import { distanceKm, type LatLng } from "../geo/distance";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Guards the DB query: a malformed id would otherwise be a Postgres cast error, not a 404. */
export function isListingId(value: string): boolean {
  return UUID_RE.test(value);
}

/** "Under 1 km", "4.2 km", "38 km". Straight-line, so callers say "about". */
export function formatDistanceKm(km: number): string {
  if (km < 1) return "Under 1 km";
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** "2012–2015", "2015", "2012+", "Up to 2015", or null when neither end is known. */
export function formatYearRange(min: number | null, max: number | null): string | null {
  if (min && max) return min === max ? `${min}` : `${min}–${max}`;
  if (min) return `${min}+`;
  if (max) return `Up to ${max}`;
  return null;
}

/** Whole dollars when the price is whole, cents otherwise. */
export function formatPriceCents(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(dollars);
}

export interface DonorVehicle {
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  engine: string | null;
  transmission: string | null;
  body: string | null;
  odometer_km: number | null;
  photo_urls: string[] | null;
}

/** "2015 HONDA Civic LX", or null if the vehicle has no identifying fields at all. */
export function describeVehicle(vehicle: Pick<DonorVehicle, "year" | "make" | "model" | "trim">): string | null {
  const title = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ");
  return title || null;
}

/**
 * Where to measure the listing from: its own pin when it has one (private sellers' pins
 * are already fuzzed at publish time), else its city's centre.
 */
export function listingPoint(
  listing: { lat: number | null; lng: number | null },
  city: LatLng | null
): LatLng | null {
  if (listing.lat != null && listing.lng != null) return { lat: listing.lat, lng: listing.lng };
  return city;
}

/** Distance from the buyer, or null when either end is unknown. */
export function distanceFromBuyer(listing: LatLng | null, buyer: LatLng | null): number | null {
  if (!listing || !buyer) return null;
  return distanceKm(listing, buyer);
}

export type MessageAction =
  | { kind: "sign_in"; href: string }
  | { kind: "own_listing" }
  | { kind: "sold" }
  | { kind: "message"; href: string };

/** What the "Message seller" button should do for this viewer. */
export function messageAction(
  listing: { id: string; seller_id: string; status: string },
  viewerId: string | null
): MessageAction {
  if (viewerId && viewerId === listing.seller_id) return { kind: "own_listing" };
  if (listing.status === "sold") return { kind: "sold" };
  if (!viewerId) {
    return { kind: "sign_in", href: `/login?next=${encodeURIComponent(`/listings/${listing.id}`)}` };
  }
  // #32 turns this into "create or open the conversation"; /inbox is the landing spot.
  return { kind: "message", href: `/inbox?listing=${listing.id}` };
}

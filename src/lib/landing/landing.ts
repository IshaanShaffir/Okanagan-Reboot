// Pure helpers behind the landing page sections. No Supabase or React here so they
// can be unit tested in Node and shared by server and client components.

import { distanceKm, type LatLng } from "../geo/distance";

export interface FitFields {
  fit_make: string | null;
  fit_model: string | null;
  fit_year_min: number | null;
  fit_year_max: number | null;
}

/**
 * VIN decoding stores makes shouted ("HYUNDAI"); show them the way people write them.
 * Short makes are acronyms (BMW, GMC, KIA is the exception people still write "Kia").
 */
export function displayMake(make: string): string {
  const trimmed = make.trim();
  if (trimmed !== trimmed.toUpperCase()) return trimmed;
  if (trimmed.length <= 3 && trimmed !== "KIA") return trimmed;
  return trimmed
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_, sep: string, letter: string) => sep + letter.toUpperCase());
}

/** "2017 Toyota Corolla", "2010–2014 Volkswagen Golf", or null with no fitment. */
export function fitVehicleLabel(listing: FitFields): string | null {
  const { fit_year_min: min, fit_year_max: max } = listing;
  const years = min && max ? (min === max ? `${min}` : `${min}–${max}`) : min ? `${min}+` : max ? `≤${max}` : null;
  const make = listing.fit_make ? displayMake(listing.fit_make) : null;
  const label = [years, make, listing.fit_model].filter(Boolean).join(" ");
  return label || null;
}

/** Whole dollars, CAD: "$1,200". */
export function formatDollars(cents: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(Math.round(cents / 100));
}

export interface LocatedListing {
  id: string;
  lat: number | null;
  lng: number | null;
}

/** Listings with a location, nearest first, each with its distance from `origin`. */
export function byDistance<T extends LocatedListing>(
  listings: T[],
  origin: LatLng
): (T & { lat: number; lng: number; distanceKm: number })[] {
  return listings
    .filter((listing): listing is T & { lat: number; lng: number } => listing.lat != null && listing.lng != null)
    .map((listing) => ({ ...listing, distanceKm: distanceKm(origin, { lat: listing.lat, lng: listing.lng }) }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.id.localeCompare(b.id));
}

/**
 * Map display positions. Listing locations are approximate (often the city's centre),
 * so many share one exact point and would stack as a single pin. Those are fanned out
 * on a small ring around it; distances elsewhere still use the real point.
 */
export function spreadOverlapping<T extends { id: string; lat: number; lng: number }>(
  points: T[],
  ringKm = 3
): (T & { displayLat: number; displayLng: number })[] {
  const groups = new Map<string, T[]>();
  for (const point of points) {
    const key = `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`;
    groups.set(key, [...(groups.get(key) ?? []), point]);
  }
  return [...groups.values()].flatMap((group) =>
    group.map((point, i) => {
      if (group.length === 1) return { ...point, displayLat: point.lat, displayLng: point.lng };
      // Rings grow with the crowd so pins stay apart: 6 on the first, 12 on the next…
      const ring = i < 6 ? 1 : 2;
      const slots = ring === 1 ? Math.min(group.length, 6) : group.length - 6;
      const index = ring === 1 ? i : i - 6;
      const angle = (2 * Math.PI * index) / slots + (ring === 2 ? Math.PI / slots : 0);
      const km = ringKm * ring;
      return {
        ...point,
        displayLat: point.lat + (km / 111.32) * Math.sin(angle),
        displayLng: point.lng + (km / (111.32 * Math.cos((point.lat * Math.PI) / 180))) * Math.cos(angle),
      };
    })
  );
}

/** "< 1 km", "2.1 km", "12 km". Many listings sit on their city's centre point. */
export function formatKm(km: number): string {
  if (km < 1) return "< 1 km";
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}


// Pure helpers behind the search results map (#29). No Leaflet imports here, so
// they're unit tested in Node and safe to import from server code.

import type { LatLng } from "../geo/distance";
import type { SearchResult } from "./search";

export interface MapPin {
  id: string;
  point: LatLng;
  title: string;
  /** Short label drawn on the pin itself, e.g. "$215" or "$1.2k". */
  priceLabel: string;
  /** Full price for the popup, e.g. "$1,250". */
  price: string;
  distanceKm: number | null;
  cityName: string | null;
  likelyCompatible: boolean;
}

/** The middle of the Okanagan (between Kelowna and Vernon). */
export const OKANAGAN_CENTER: LatLng = { lat: 50.0, lng: -119.45 };

/** Whole dollars when the price is whole, else exactly two decimals ("$1,250.50"). */
const cad = (fractionDigits: 0 | 2) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  });

/** Compact enough to fit on a map pin: "$85", "$215", "$1.2k", "$12k". */
export function formatPinPrice(dollars: number): string {
  if (dollars >= 10_000) return `$${Math.round(dollars / 1000)}k`;
  if (dollars >= 1_000) return `$${(dollars / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return cad(0).format(Math.round(dollars));
}

/** One pin per result that has a location; results without one are list-only. */
export function mapPins(results: SearchResult[]): MapPin[] {
  return results.flatMap(({ listing, fitment, point }) =>
    point
      ? [
          {
            id: listing.id,
            point,
            title: listing.title,
            priceLabel: formatPinPrice(listing.price),
            price: cad(listing.price % 1 === 0 ? 0 : 2).format(listing.price),
            distanceKm: listing.distanceKm ?? null,
            cityName: listing.cityName ?? null,
            likelyCompatible: fitment === "likely_compatible",
          },
        ]
      : []
  );
}

const KM_PER_DEGREE_LAT = 111.32;

/**
 * South-west / north-east corners that fit every pin, plus the whole radius circle
 * around the buyer's city when there is one. Null when there's nothing to show.
 */
export function mapBounds(
  points: LatLng[],
  origin: LatLng | null,
  radiusKm: number | null
): [[number, number], [number, number]] | null {
  const all = [...points];
  if (origin) {
    all.push(origin);
    if (radiusKm) {
      const dLat = radiusKm / KM_PER_DEGREE_LAT;
      const dLng = radiusKm / (KM_PER_DEGREE_LAT * Math.cos((origin.lat * Math.PI) / 180));
      all.push(
        { lat: origin.lat - dLat, lng: origin.lng - dLng },
        { lat: origin.lat + dLat, lng: origin.lng + dLng }
      );
    }
  }
  if (all.length === 0) return null;
  const lats = all.map((p) => p.lat);
  const lngs = all.map((p) => p.lng);
  return [
    [Math.min(...lats), Math.min(...lngs)],
    [Math.max(...lats), Math.max(...lngs)],
  ];
}

import type { FitmentStatus } from "@/components/fitment-badge";

export interface SearchVehicle {
  year: number;
  make: string;
  model: string;
}

export interface ListingFit {
  fitMake: string | null;
  fitModel: string | null;
  fitYearMin: number | null;
  fitYearMax: number | null;
}

// A year this close outside the listed range still shows, as "Check fitment": AI fit
// ranges are estimates, and parts often carry over a year or two between generations.
export const NEAR_MISS_YEARS = 2;

// Buyers type "Chevy" or "VW"; listings store what NHTSA decodes ("CHEVROLET").
const MAKE_ALIASES: Record<string, string> = {
  chevy: "chevrolet",
  vw: "volkswagen",
  merc: "mercedesbenz",
  mercedes: "mercedesbenz",
};

// Case, spaces and punctuation don't matter: "F150" = "F-150", "crv" = "CR-V".
export function normalizeVehicleText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function normalizeMake(make: string): string {
  const normalized = normalizeVehicleText(make);
  return MAKE_ALIASES[normalized] ?? normalized;
}

function modelsMatch(listingModel: string, vehicle: SearchVehicle): boolean {
  const listing = normalizeVehicleText(listingModel);
  const searched = normalizeVehicleText(vehicle.model);
  if (!listing || !searched) return false;
  // Mazda's "Mazda3" vs a buyer typing make "Mazda", model "3" (or the reverse).
  const make = normalizeMake(vehicle.make);
  return listing === searched || listing === make + searched || make + listing === searched;
}

/**
 * How well a listing fits the buyer's vehicle, or null if it shouldn't be shown at all.
 *
 *   likely_compatible  make + model match and the year is inside the fit range
 *   check_fitment      make + model match, but the fit years are unknown, or the year is
 *                      within NEAR_MISS_YEARS of the range
 */
export function getFitmentStatus(
  listing: ListingFit,
  vehicle: SearchVehicle,
): FitmentStatus | null {
  if (!listing.fitMake || !listing.fitModel) return null;
  if (normalizeMake(listing.fitMake) !== normalizeMake(vehicle.make)) return null;
  if (!modelsMatch(listing.fitModel, vehicle)) return null;

  const { fitYearMin: min, fitYearMax: max } = listing;
  if (min === null && max === null) return "check_fitment";

  const lower = min ?? -Infinity;
  const upper = max ?? Infinity;
  if (vehicle.year >= lower && vehicle.year <= upper) return "likely_compatible";
  if (vehicle.year >= lower - NEAR_MISS_YEARS && vehicle.year <= upper + NEAR_MISS_YEARS) {
    return "check_fitment";
  }
  return null;
}

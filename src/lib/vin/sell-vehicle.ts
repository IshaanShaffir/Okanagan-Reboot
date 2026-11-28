import { VinDecodeRequestSchema } from "./schema";

// Nothing on the road has run this far; it's here to catch typos like "1500000"
// meant as "150000" and accidental extra digits, not to be a legal limit.
export const MAX_ODOMETER_KM = 2_000_000;

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Client-side mirror of the API route's VIN validation, so the seller gets the
 * error before we spend a round trip. Also uppercases, since VINs are canonical
 * uppercase and the decode route uppercases anyway.
 */
export function validateVinInput(raw: string): Validated<string> {
  const parsed = VinDecodeRequestSchema.safeParse({ vin: raw });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid VIN" };
  }
  return { ok: true, value: parsed.data.vin.toUpperCase() };
}

/** Odometer is required on save: it's the one condition signal buyers always look for. */
export function parseOdometerKm(raw: string): Validated<number> {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: false, error: "Enter the odometer reading" };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "Odometer must be a whole number of kilometres" };
  }
  const value = Number.parseInt(trimmed, 10);
  if (value > MAX_ODOMETER_KM) {
    return { ok: false, error: "That odometer reading looks too high" };
  }
  return { ok: true, value };
}

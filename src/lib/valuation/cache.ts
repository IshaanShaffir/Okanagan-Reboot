import { createHash } from "node:crypto";
import {
  ValuationResponseSchema,
  type DamageLevel,
  type ValuationResponse,
} from "./schema";

// Valuation caching (#35). A decode or a parts list is a property of the VIN, so
// those get one slot each. A valuation isn't: ask about the same car at 90,000 km
// and at 300,000 km and the right answers differ. So `ai_cache.valuation_json`
// holds a map of input-key → valuation, and only an exact input match is reused.

/** Keep the most recent few per VIN; a seller trying numbers shouldn't grow it forever. */
export const MAX_CACHED_VALUATIONS = 10;

export interface ValuationCacheInputs {
  odometer_km: number;
  damage: DamageLevel;
  damage_notes?: string | null;
}

/**
 * Stable key for one set of inputs. Notes are hashed in rather than concatenated
 * so a long paragraph doesn't become a long JSON key.
 */
export function valuationCacheKey(inputs: ValuationCacheInputs): string {
  const notes = inputs.damage_notes?.trim() ?? "";
  const digest = createHash("sha1")
    .update(JSON.stringify([inputs.odometer_km, inputs.damage, notes]))
    .digest("hex")
    .slice(0, 12);
  return `${inputs.odometer_km}:${inputs.damage}:${digest}`;
}

/**
 * Pull one valuation out of the stored map. Anything that doesn't parse — an older
 * shape, a hand-edited row — is treated as a miss rather than trusted.
 */
export function readCachedValuation(
  stored: unknown,
  key: string
): ValuationResponse | null {
  if (stored === null || typeof stored !== "object" || Array.isArray(stored)) {
    return null;
  }
  const entry = (stored as Record<string, unknown>)[key];
  if (entry === undefined) return null;

  const parsed = ValuationResponseSchema.safeParse(entry);
  return parsed.success ? parsed.data : null;
}

/**
 * Add a valuation to the stored map, dropping the oldest entries past the cap.
 * Insertion order is the age order: re-storing a key moves it to the end.
 */
export function writeCachedValuation(
  stored: unknown,
  key: string,
  valuation: ValuationResponse
): Record<string, ValuationResponse> {
  const existing =
    stored !== null && typeof stored === "object" && !Array.isArray(stored)
      ? (stored as Record<string, ValuationResponse>)
      : {};

  const next: Record<string, ValuationResponse> = {};
  for (const [existingKey, value] of Object.entries(existing)) {
    if (existingKey !== key) next[existingKey] = value;
  }
  next[key] = valuation;

  const keys = Object.keys(next);
  if (keys.length <= MAX_CACHED_VALUATIONS) return next;

  const trimmed: Record<string, ValuationResponse> = {};
  for (const keep of keys.slice(keys.length - MAX_CACHED_VALUATIONS)) {
    trimmed[keep] = next[keep];
  }
  return trimmed;
}

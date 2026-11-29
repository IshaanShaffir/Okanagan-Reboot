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

function asRecord(stored: unknown): Record<string, unknown> {
  return stored !== null && typeof stored === "object" && !Array.isArray(stored)
    ? (stored as Record<string, unknown>)
    : {};
}

/**
 * Pull one valuation out of the stored map. Anything that doesn't parse — an older
 * shape, a hand-edited row — is treated as a miss rather than trusted.
 *
 * An entry whose parts total was unavailable is also a miss: it's an incomplete
 * answer born of a transient parts failure, and serving it again would freeze that
 * failure in place instead of retrying.
 */
export function readCachedValuation(
  stored: unknown,
  key: string
): ValuationResponse | null {
  const entry = asRecord(stored)[key];
  if (entry === undefined) return null;

  const parsed = ValuationResponseSchema.safeParse(entry);
  if (!parsed.success) return null;
  if (parsed.data.options.parts.parts_source === "unavailable") return null;

  return parsed.data;
}

/**
 * Add a valuation to the stored map, keeping the most recent entries by
 * `generated_at` and dropping the rest.
 *
 * Age can't be read from key order: the column is `jsonb`, which normalises keys by
 * length then bytes, so insertion order is gone the moment it round-trips through
 * Postgres. Every entry carries its own timestamp, so that's what decides.
 */
export function writeCachedValuation(
  stored: unknown,
  key: string,
  valuation: ValuationResponse
): Record<string, ValuationResponse> {
  const entries: [string, ValuationResponse][] = [[key, valuation]];

  for (const [existingKey, value] of Object.entries(asRecord(stored))) {
    if (existingKey === key) continue;
    const parsed = ValuationResponseSchema.safeParse(value);
    // Drop anything that no longer matches the contract rather than carrying it
    // forward: it could never be served anyway.
    if (parsed.success) entries.push([existingKey, parsed.data]);
  }

  // Newest first. The entry being written is already at the head, so it survives a
  // tie with an equal timestamp.
  entries.sort(
    ([, a], [, b]) => Date.parse(b.generated_at) - Date.parse(a.generated_at)
  );

  return Object.fromEntries(entries.slice(0, MAX_CACHED_VALUATIONS));
}

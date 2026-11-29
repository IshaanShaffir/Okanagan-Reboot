import { describe, expect, it } from "vitest";
import {
  MAX_CACHED_VALUATIONS,
  readCachedValuation,
  valuationCacheKey,
  writeCachedValuation,
} from "./cache";
import { ValuationResponseSchema, type ValuationResponse } from "./schema";

// The shape a real call returns, so the cache is tested against the actual contract
// rather than a hand-rolled approximation.
const valuation: ValuationResponse = ValuationResponseSchema.parse({
  vin: "19XFB2F59FE000001",
  vehicle: {
    vin: "19XFB2F59FE000001",
    year: 2015,
    make: "HONDA",
    model: "Civic",
    trim: "LX",
    engine: "1.8L 4-cyl",
    transmission: "Continuously Variable Transmission (CVT)",
    body: "Sedan/Saloon",
  },
  odometer_km: 198000,
  damage: "light",
  options: {
    whole: {
      revenue_cents_min: 680000,
      revenue_cents_max: 880000,
      net_cents: 780000,
      rationale: "High km but strong local demand.",
    },
    parts: {
      parts_value_cents: 654500,
      listing_count: 20,
      parts_source: "cached",
      sell_through: 0.7,
      parts_revenue_cents: 458150,
      shell_scrap_cents: 32500,
      labour_hours: 30,
      labour_cost_cents: 165000,
      storage_months: 5,
      storage_cost_cents: 37500,
      disposal_cost_cents: 45000,
      net_cents: 407000,
      rationale: "Hours driven by pulling the CVT and engine.",
    },
    scrap: {
      revenue_cents_min: 25000,
      revenue_cents_max: 40000,
      net_cents: 32500,
      estimated_weight_kg: 1180,
      rationale: "About 1,180 kg at $250-300/t.",
    },
  },
  recommendation: "whole",
  assumptions: { labour_rate_cents_per_hour: 5500, storage_cents_per_month: 7500 },
  comparables: [
    { description: "2014 Civic LX, 185,000 km", price_cad: 9500, note: "Lower km" },
  ],
  confidence: "medium",
  generated_at: "2026-11-29T03:02:03.876Z",
});

describe("valuationCacheKey", () => {
  const base = { odometer_km: 198000, damage: "light" as const, damage_notes: null };

  it("is stable for the same inputs", () => {
    expect(valuationCacheKey(base)).toBe(valuationCacheKey({ ...base }));
  });

  it("changes with the odometer — a different mileage is a different question", () => {
    expect(valuationCacheKey(base)).not.toBe(
      valuationCacheKey({ ...base, odometer_km: 90000 })
    );
  });

  it("changes with the damage level", () => {
    expect(valuationCacheKey(base)).not.toBe(
      valuationCacheKey({ ...base, damage: "heavy" })
    );
  });

  it("changes with the notes, which the model also sees", () => {
    expect(valuationCacheKey(base)).not.toBe(
      valuationCacheKey({ ...base, damage_notes: "Rear quarter caved in" })
    );
  });

  it("treats blank, whitespace and absent notes as the same", () => {
    const key = valuationCacheKey(base);
    expect(valuationCacheKey({ ...base, damage_notes: "" })).toBe(key);
    expect(valuationCacheKey({ ...base, damage_notes: "   " })).toBe(key);
    expect(valuationCacheKey({ odometer_km: 198000, damage: "light" })).toBe(key);
  });

  it("keeps a long note from becoming a long key", () => {
    const key = valuationCacheKey({ ...base, damage_notes: "x".repeat(500) });
    expect(key.length).toBeLessThan(40);
  });
});

/** The same valuation, generated at a different moment. */
function at(timestamp: string): ValuationResponse {
  return { ...valuation, generated_at: timestamp };
}

/** A valuation whose parts total couldn't be worked out. */
const incomplete: ValuationResponse = {
  ...valuation,
  options: {
    ...valuation.options,
    parts: {
      ...valuation.options.parts,
      parts_source: "unavailable",
      parts_value_cents: 0,
      listing_count: 0,
      parts_revenue_cents: 0,
      net_cents: -215000,
    },
  },
};

describe("readCachedValuation", () => {
  const key = valuationCacheKey(valuation);

  it("returns a stored valuation", () => {
    expect(readCachedValuation({ [key]: valuation }, key)).toEqual(valuation);
  });

  it("misses on an entry whose parts total was unavailable", () => {
    // Otherwise a transient parts failure gets frozen in and never retried.
    expect(readCachedValuation({ [key]: incomplete }, key)).toBeNull();
  });

  it("misses on a different key", () => {
    expect(readCachedValuation({ [key]: valuation }, "other")).toBeNull();
  });

  it("misses rather than trusting an entry that fails the contract", () => {
    const corrupt = { [key]: { ...valuation, recommendation: "melt_it_down" } };
    expect(readCachedValuation(corrupt, key)).toBeNull();
  });

  it("tolerates a null, array or scalar column value", () => {
    expect(readCachedValuation(null, key)).toBeNull();
    expect(readCachedValuation([valuation], key)).toBeNull();
    expect(readCachedValuation("nonsense", key)).toBeNull();
  });
});

describe("writeCachedValuation", () => {
  it("adds an entry to an empty column", () => {
    const next = writeCachedValuation(null, "k1", valuation);
    expect(Object.keys(next)).toEqual(["k1"]);
  });

  it("keeps entries for other inputs", () => {
    const next = writeCachedValuation({ k1: valuation }, "k2", valuation);
    expect(Object.keys(next).sort()).toEqual(["k1", "k2"]);
  });

  it("re-storing a key replaces the entry", () => {
    const updated = { ...valuation, recommendation: "parts" as const };
    const next = writeCachedValuation({ k1: valuation, k2: valuation }, "k1", updated);
    expect(Object.keys(next).sort()).toEqual(["k1", "k2"]);
    expect(next.k1.recommendation).toBe("parts");
  });

  it("keeps the newest by generated_at, not by key order", () => {
    // jsonb normalises keys by length then bytes, so what comes back out of
    // Postgres is in no useful order — the live row returned '95000:…' before
    // '198000:…' despite being written second. Age has to come from the entries.
    const scrambled = {
      oldest: at("2026-11-01T00:00:00.000Z"),
      newest: at("2026-11-28T00:00:00.000Z"),
      middle: at("2026-11-15T00:00:00.000Z"),
    };

    const next = writeCachedValuation(scrambled, "added", at("2026-11-29T00:00:00.000Z"));
    const byAge = Object.entries(next)
      .sort(([, a], [, b]) => Date.parse(b.generated_at) - Date.parse(a.generated_at))
      .map(([key]) => key);

    expect(byAge).toEqual(["added", "newest", "middle", "oldest"]);
  });

  it("drops the oldest entries past the cap, whatever order they arrive in", () => {
    // Build a full cache, then insert one older and one newer entry.
    const stored: Record<string, ValuationResponse> = {};
    for (let i = 0; i < MAX_CACHED_VALUATIONS; i++) {
      stored[`k${i}`] = at(`2026-11-${String(i + 1).padStart(2, "0")}T00:00:00.000Z`);
    }

    const withNewer = writeCachedValuation(stored, "newer", at("2026-12-01T00:00:00.000Z"));
    expect(Object.keys(withNewer)).toHaveLength(MAX_CACHED_VALUATIONS);
    expect(withNewer).toHaveProperty("newer");
    // k0 was the oldest, so it's the one that goes.
    expect(withNewer).not.toHaveProperty("k0");

    const withOlder = writeCachedValuation(stored, "older", at("2020-01-01T00:00:00.000Z"));
    expect(Object.keys(withOlder)).toHaveLength(MAX_CACHED_VALUATIONS);
    // An entry older than everything already cached doesn't evict a fresher one.
    expect(withOlder).not.toHaveProperty("older");
  });

  it("the entry being written survives a tie on generated_at", () => {
    const sameTime = "2026-11-29T00:00:00.000Z";
    const stored: Record<string, ValuationResponse> = {};
    for (let i = 0; i < MAX_CACHED_VALUATIONS; i++) {
      stored[`k${i}`] = at(sameTime);
    }
    const next = writeCachedValuation(stored, "mine", at(sameTime));
    expect(next).toHaveProperty("mine");
    expect(Object.keys(next)).toHaveLength(MAX_CACHED_VALUATIONS);
  });

  it("discards stored entries that no longer match the contract", () => {
    const next = writeCachedValuation(
      { broken: { recommendation: "melt_it_down" }, k1: valuation },
      "k2",
      valuation
    );
    expect(Object.keys(next).sort()).toEqual(["k1", "k2"]);
  });

  it("round-trips through read", () => {
    const key = valuationCacheKey(valuation);
    const stored = writeCachedValuation(null, key, valuation);
    expect(readCachedValuation(stored, key)).toEqual(valuation);
  });
});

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

describe("readCachedValuation", () => {
  const key = valuationCacheKey(valuation);

  it("returns a stored valuation", () => {
    expect(readCachedValuation({ [key]: valuation }, key)).toEqual(valuation);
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

  it("re-storing a key replaces it and moves it to newest", () => {
    const updated = { ...valuation, recommendation: "parts" as const };
    const next = writeCachedValuation({ k1: valuation, k2: valuation }, "k1", updated);
    expect(Object.keys(next)).toEqual(["k2", "k1"]);
    expect(next.k1.recommendation).toBe("parts");
  });

  it("drops the oldest entries past the cap", () => {
    let stored: Record<string, ValuationResponse> = {};
    for (let i = 0; i < MAX_CACHED_VALUATIONS + 3; i++) {
      stored = writeCachedValuation(stored, `k${i}`, valuation);
    }
    const keys = Object.keys(stored);
    expect(keys).toHaveLength(MAX_CACHED_VALUATIONS);
    expect(keys[0]).toBe("k3");
    expect(keys.at(-1)).toBe(`k${MAX_CACHED_VALUATIONS + 2}`);
  });

  it("round-trips through read", () => {
    const key = valuationCacheKey(valuation);
    const stored = writeCachedValuation(null, key, valuation);
    expect(readCachedValuation(stored, key)).toEqual(valuation);
  });
});

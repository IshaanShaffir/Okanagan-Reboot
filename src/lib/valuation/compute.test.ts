import { describe, expect, it } from "vitest";
import type { SuggestedPart } from "../parts/schema";
import { SELL_THROUGH_OPTIONS, VALUATION_ASSUMPTIONS } from "./assumptions";
import {
  computeOptions,
  computePartOut,
  pickRecommendation,
  sumPartsValueCents,
} from "./compute";
import type { AiValuation, PartsSource } from "./schema";

function part(priceMin: number, priceMax: number): SuggestedPart {
  return {
    name: "Alternator",
    category: "Alternator",
    price_min: priceMin,
    price_max: priceMax,
    fit_year_min: 2012,
    fit_year_max: 2015,
    confidence: "high",
    notes: null,
  };
}

const ai: AiValuation = {
  whole_vehicle: { price_min: 4000, price_max: 5000, rationale: "Runs, high km." },
  scrap: {
    price_min: 400,
    price_max: 600,
    estimated_weight_kg: 1300,
    rationale: "Shred price by weight.",
  },
  parting_out: {
    labour_hours: 20,
    storage_months: 4,
    disposal_cost_cad: 200,
    rationale: "Common car, parts move.",
  },
  comparables: [{ description: "2015 Civic LX, 180k km", price_cad: 4500, note: null }],
  confidence: "medium",
};

describe("sumPartsValueCents", () => {
  it("sums each part's price midpoint, in cents", () => {
    // (100+200)/2 = 150, (40+60)/2 = 50 → $200
    expect(sumPartsValueCents([part(100, 200), part(40, 60)])).toBe(20_000);
  });

  it("handles a half-dollar midpoint without losing a cent", () => {
    // (100+101)/2 = 100.5 → 10050 cents
    expect(sumPartsValueCents([part(100, 101)])).toBe(10_050);
  });

  it("is zero for an empty list", () => {
    expect(sumPartsValueCents([])).toBe(0);
  });

  it("handles a realistic 26-part list without drift", () => {
    const parts = Array.from({ length: 26 }, () => part(80, 120));
    expect(sumPartsValueCents(parts)).toBe(26 * 10_000);
  });
});

describe("computeOptions", () => {
  const options = computeOptions({
    ai,
    partsValueCents: 418_000,
    listingCount: 26,
    partsSource: "cached",
  });

  it("nets parting out per #36: revenue − costs + shell scrap", () => {
    // $4,180 × 0.7 = $2,926 revenue
    //   − (20h × $55) $1,100 − (4mo × $75) $300 − $200 disposal + $500 shell
    //   = $1,826
    expect(options.parts.sell_through).toBe(0.7);
    expect(options.parts.parts_revenue_cents).toBe(292_600);
    expect(options.parts.labour_cost_cents).toBe(110_000);
    expect(options.parts.storage_cost_cents).toBe(30_000);
    expect(options.parts.disposal_cost_cents).toBe(20_000);
    expect(options.parts.shell_scrap_cents).toBe(50_000);
    expect(options.parts.net_cents).toBe(182_600);
  });

  it("keeps the full parts value alongside the discounted revenue", () => {
    // The page shows both: what's listed, and what's assumed to sell.
    expect(options.parts.parts_value_cents).toBe(418_000);
  });

  it("credits the shell scrap at the same value as scrapping it whole", () => {
    expect(options.parts.shell_scrap_cents).toBe(options.scrap.net_cents);
  });

  it("raises the part-out net as sell-through rises", () => {
    const nets = SELL_THROUGH_OPTIONS.map(
      (sellThrough) =>
        computeOptions({
          ai,
          partsValueCents: 418_000,
          listingCount: 26,
          partsSource: "cached",
          sellThrough,
        }).parts.net_cents
    );
    expect(nets).toEqual([...nets].sort((a, b) => a - b));
    expect(new Set(nets).size).toBe(SELL_THROUGH_OPTIONS.length);
  });

  it("uses the midpoint of the model's range as the net for whole and scrap", () => {
    expect(options.whole.net_cents).toBe(450_000);
    expect(options.scrap.net_cents).toBe(50_000);
  });

  it("keeps the model's own numbers visible alongside the derived ones", () => {
    expect(options.parts.labour_hours).toBe(20);
    expect(options.parts.storage_months).toBe(4);
    expect(options.parts.listing_count).toBe(26);
    expect(options.whole.revenue_cents_min).toBe(400_000);
    expect(options.scrap.estimated_weight_kg).toBe(1300);
  });

  it("lets parting out go negative rather than clamping it", () => {
    const thin = computeOptions({
      ai: { ...ai, parting_out: { ...ai.parting_out, labour_hours: 60 } },
      partsValueCents: 50_000,
      listingCount: 4,
      partsSource: "cached",
    });
    // $500 of parts at 70% against $3,300 of labour, even with the shell credited:
    // a real answer, and it's "don't".
    expect(thin.parts.net_cents).toBeLessThan(0);
  });

  it("honours injected assumptions", () => {
    const cheaper = computeOptions({
      ai,
      partsValueCents: 418_000,
      listingCount: 26,
      partsSource: "cached",
      assumptions: { ...VALUATION_ASSUMPTIONS, labourRateCentsPerHour: 1_000 },
    });
    expect(cheaper.parts.labour_cost_cents).toBe(20_000);
  });
});

describe("computePartOut", () => {
  // This is the function the page re-runs on every selector change, so it has to
  // give the same answer as the route for the same sell-through.
  const options = computeOptions({
    ai,
    partsValueCents: 418_000,
    listingCount: 26,
    partsSource: "cached",
  });

  it("matches computeOptions when re-run with the same sell-through", () => {
    expect(computePartOut(options.parts, options.scrap.net_cents, 0.7)).toEqual(
      options.parts
    );
  });

  it("recomputes revenue and net for a different sell-through", () => {
    const low = computePartOut(options.parts, options.scrap.net_cents, 0.5);
    // $4,180 × 0.5 = $2,090 − $1,100 − $300 − $200 + $500 = $990
    expect(low.parts_revenue_cents).toBe(209_000);
    expect(low.net_cents).toBe(99_000);
    expect(low.sell_through).toBe(0.5);
  });

  it("leaves the costs and the model's figures untouched", () => {
    const high = computePartOut(options.parts, options.scrap.net_cents, 0.9);
    expect(high.labour_cost_cents).toBe(options.parts.labour_cost_cents);
    expect(high.storage_cost_cents).toBe(options.parts.storage_cost_cents);
    expect(high.disposal_cost_cents).toBe(options.parts.disposal_cost_cents);
    expect(high.labour_hours).toBe(options.parts.labour_hours);
    expect(high.parts_value_cents).toBe(options.parts.parts_value_cents);
  });

  it("is repeatable — moving the selector back and forth lands on the same number", () => {
    const once = computePartOut(options.parts, options.scrap.net_cents, 0.5);
    const back = computePartOut(once, options.scrap.net_cents, 0.7);
    expect(back.net_cents).toBe(options.parts.net_cents);
  });
});

describe("pickRecommendation", () => {
  function optionsWith(
    wholeNet: number,
    partsNet: number,
    scrapNet: number,
    partsSource: PartsSource = "cached"
  ) {
    const base = computeOptions({
      ai,
      partsValueCents: 0,
      listingCount: 0,
      partsSource,
    });
    return {
      whole: { ...base.whole, net_cents: wholeNet },
      parts: { ...base.parts, net_cents: partsNet },
      scrap: { ...base.scrap, net_cents: scrapNet },
    };
  }

  it("picks the highest net", () => {
    expect(pickRecommendation(optionsWith(450_000, 258_000, 50_000))).toBe("whole");
    expect(pickRecommendation(optionsWith(200_000, 258_000, 50_000))).toBe("parts");
    expect(pickRecommendation(optionsWith(20_000, -5_000, 50_000))).toBe("scrap");
  });

  it("never recommends parting out when there was no parts list to total", () => {
    const options = optionsWith(100, 999_999, 50, "unavailable");
    expect(pickRecommendation(options)).toBe("whole");
  });

  it("prefers the least work on a tie", () => {
    expect(pickRecommendation(optionsWith(100_000, 100_000, 100_000))).toBe("whole");
    expect(pickRecommendation(optionsWith(50_000, 100_000, 100_000))).toBe("scrap");
  });
});

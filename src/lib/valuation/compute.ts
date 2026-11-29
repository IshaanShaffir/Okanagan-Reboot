import type { SuggestedPart } from "../parts/schema";
import { VALUATION_ASSUMPTIONS, type ValuationAssumptions } from "./assumptions";
import type {
  AiValuation,
  PartsSource,
  ValuationOptionKey,
  ValuationResponse,
} from "./schema";

// The arithmetic half of a valuation (#35). Deliberately pure: the model supplies
// judgement (resale, scrap, hours), everything that can be *calculated* is
// calculated here so the numbers are reproducible and the page can show the math.

/**
 * Parts value is the sum of each suggested part's price midpoint — the same list
 * the seller reviewed, so the valuation can't contradict the review screen.
 * Prices in the #13 contract are whole dollars; this returns cents.
 */
export function sumPartsValueCents(parts: SuggestedPart[]): number {
  return parts.reduce((total, part) => {
    const midpointDollars = (part.price_min + part.price_max) / 2;
    return total + Math.round(midpointDollars * 100);
  }, 0);
}

function midpointCents(minDollars: number, maxDollars: number): number {
  return Math.round(((minDollars + maxDollars) / 2) * 100);
}

export interface ComputeValuationInput {
  ai: AiValuation;
  partsValueCents: number;
  listingCount: number;
  partsSource: PartsSource;
  assumptions?: ValuationAssumptions;
}

export type ValuationOptions = ValuationResponse["options"];

export function computeOptions({
  ai,
  partsValueCents,
  listingCount,
  partsSource,
  assumptions = VALUATION_ASSUMPTIONS,
}: ComputeValuationInput): ValuationOptions {
  const labourCostCents = Math.round(
    ai.parting_out.labour_hours * assumptions.labourRateCentsPerHour
  );
  const storageCostCents = Math.round(
    ai.parting_out.storage_months * assumptions.storageCentsPerMonth
  );
  const disposalCostCents = ai.parting_out.disposal_cost_cad * 100;

  return {
    whole: {
      revenue_cents_min: ai.whole_vehicle.price_min * 100,
      revenue_cents_max: ai.whole_vehicle.price_max * 100,
      net_cents: midpointCents(
        ai.whole_vehicle.price_min,
        ai.whole_vehicle.price_max
      ),
      rationale: ai.whole_vehicle.rationale,
    },
    parts: {
      parts_value_cents: partsValueCents,
      listing_count: listingCount,
      parts_source: partsSource,
      labour_hours: ai.parting_out.labour_hours,
      labour_cost_cents: labourCostCents,
      storage_months: ai.parting_out.storage_months,
      storage_cost_cents: storageCostCents,
      disposal_cost_cents: disposalCostCents,
      net_cents:
        partsValueCents - labourCostCents - storageCostCents - disposalCostCents,
      rationale: ai.parting_out.rationale,
    },
    scrap: {
      revenue_cents_min: ai.scrap.price_min * 100,
      revenue_cents_max: ai.scrap.price_max * 100,
      net_cents: midpointCents(ai.scrap.price_min, ai.scrap.price_max),
      estimated_weight_kg: ai.scrap.estimated_weight_kg,
      rationale: ai.scrap.rationale,
    },
  };
}

/**
 * Highest net wins. Parting out is excluded when we had no parts list to total,
 * since its net would then be a pile of costs against zero revenue and would
 * always lose — a missing number shouldn't read as a recommendation.
 */
export function pickRecommendation(options: ValuationOptions): ValuationOptionKey {
  const candidates: { key: ValuationOptionKey; net: number }[] = [
    { key: "whole", net: options.whole.net_cents },
    { key: "scrap", net: options.scrap.net_cents },
  ];

  if (options.parts.parts_source !== "unavailable") {
    candidates.push({ key: "parts", net: options.parts.net_cents });
  }

  // Ties go to the earlier candidate, which orders whole → scrap → parts: prefer
  // the option that takes the least work when the money is the same.
  return candidates.reduce((best, candidate) =>
    candidate.net > best.net ? candidate : best
  ).key;
}

import type { SuggestedPart } from "../parts/schema";
import {
  DEFAULT_SELL_THROUGH,
  VALUATION_ASSUMPTIONS,
  type ValuationAssumptions,
} from "./assumptions";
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
  /** Share of listed parts that sell; defaults to DEFAULT_SELL_THROUGH. */
  sellThrough?: number;
  assumptions?: ValuationAssumptions;
}

export type ValuationOptions = ValuationResponse["options"];
export type PartOutOption = ValuationOptions["parts"];

/**
 * Parting out, line by line (#36):
 *
 *   parts value × sell-through − labour − storage − disposal + shell scrap
 *
 * The two terms beyond the obvious: not every listed part sells, and once it's
 * stripped the shell still goes to the scrapper, so that revenue belongs here too
 * rather than only in the scrap-it-whole column.
 *
 * Separated from computeOptions so the page can re-run it as the seller moves the
 * sell-through selector, without another model call and without a second formula.
 */
export function computePartOut(
  parts: Omit<PartOutOption, "net_cents" | "sell_through" | "parts_revenue_cents">,
  scrapNetCents: number,
  sellThrough: number
): PartOutOption {
  const partsRevenueCents = Math.round(parts.parts_value_cents * sellThrough);

  return {
    ...parts,
    sell_through: sellThrough,
    parts_revenue_cents: partsRevenueCents,
    shell_scrap_cents: scrapNetCents,
    net_cents:
      partsRevenueCents -
      parts.labour_cost_cents -
      parts.storage_cost_cents -
      parts.disposal_cost_cents +
      scrapNetCents,
  };
}

export function computeOptions({
  ai,
  partsValueCents,
  listingCount,
  partsSource,
  sellThrough = DEFAULT_SELL_THROUGH,
  assumptions = VALUATION_ASSUMPTIONS,
}: ComputeValuationInput): ValuationOptions {
  const labourCostCents = Math.round(
    ai.parting_out.labour_hours * assumptions.labourRateCentsPerHour
  );
  const storageCostCents = Math.round(
    ai.parting_out.storage_months * assumptions.storageCentsPerMonth
  );
  const disposalCostCents = ai.parting_out.disposal_cost_cad * 100;
  const scrapNetCents = midpointCents(ai.scrap.price_min, ai.scrap.price_max);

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
    parts: computePartOut(
      {
        parts_value_cents: partsValueCents,
        listing_count: listingCount,
        parts_source: partsSource,
        labour_hours: ai.parting_out.labour_hours,
        labour_cost_cents: labourCostCents,
        storage_months: ai.parting_out.storage_months,
        storage_cost_cents: storageCostCents,
        disposal_cost_cents: disposalCostCents,
        shell_scrap_cents: scrapNetCents,
        rationale: ai.parting_out.rationale,
      },
      scrapNetCents,
      sellThrough
    ),
    scrap: {
      revenue_cents_min: ai.scrap.price_min * 100,
      revenue_cents_max: ai.scrap.price_max * 100,
      net_cents: scrapNetCents,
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

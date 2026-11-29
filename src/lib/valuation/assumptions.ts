/**
 * The cost assumptions behind a parting-out estimate (#35).
 *
 * These are OUR numbers, not the model's — the valuation shows its math, and the
 * math has to rest on figures a human can argue with. The model is asked how many
 * hours a vehicle like this takes to strip and how long the parts sit; converting
 * that into dollars happens here.
 *
 * Illustrative Okanagan figures for the demo, not quotes. If this became a real
 * product they'd move into a settings table per yard.
 */
export interface ValuationAssumptions {
  labourRateCentsPerHour: number;
  storageCentsPerMonth: number;
}

/**
 * Share of the listed parts that actually sell. Nobody clears a whole inventory:
 * the common, high-demand parts move and the rest sit. The valuation page (#36)
 * lets the seller try each of these; the middle one is what the API returns by
 * default and what the recommendation is based on.
 */
export const SELL_THROUGH_OPTIONS = [0.5, 0.7, 0.9] as const;

export const DEFAULT_SELL_THROUGH = 0.7;

export const VALUATION_ASSUMPTIONS: ValuationAssumptions = {
  /**
   * $55/hour. A yard's own labour cost, deliberately well under the ~$120–150/hr
   * retail shop rate — the seller is doing the work, not paying a shop for it.
   */
  labourRateCentsPerHour: 5_500,

  /**
   * $75/month to keep a stripped shell and its shelf space while parts sell.
   * Covers yard space and handling, not rent on a commercial lot.
   */
  storageCentsPerMonth: 7_500,
};

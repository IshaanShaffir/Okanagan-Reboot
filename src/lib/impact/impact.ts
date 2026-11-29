// A listing's weight is its part category's average weight (part_categories.avg_weight_kg),
// so every figure here is an estimate and is always shown with a "~".

export interface ImpactListing {
  status: string;
  // Null when the listing has no category or the category has no weight.
  weightKg: number | null;
}

export interface ImpactSummary {
  // Sold parts: kept out of the scrapyard.
  savedKg: number;
  soldCount: number;
  // Published parts: available for reuse, not saved until someone buys them.
  listedKg: number;
  listedCount: number;
}

export const EMPTY_IMPACT: ImpactSummary = { savedKg: 0, soldCount: 0, listedKg: 0, listedCount: 0 };

// Supabase returns numeric columns as strings, and an embedded category may be missing.
export function toWeightKg(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const kg = Number(value);
  return Number.isFinite(kg) && kg > 0 ? kg : null;
}

export function summarizeImpact(listings: ImpactListing[]): ImpactSummary {
  const summary = { ...EMPTY_IMPACT };
  for (const { status, weightKg } of listings) {
    // A part with no known weight still counts as sold or listed; it just adds no kg.
    if (status === "sold") {
      summary.soldCount += 1;
      summary.savedKg += weightKg ?? 0;
    } else if (status === "published") {
      summary.listedCount += 1;
      summary.listedKg += weightKg ?? 0;
    }
  }
  return summary;
}

/** "~0.8 kg", "~25 kg", "~640 kg", then tonnes from 1,000 kg: "~1.3 t", "~12 t". */
export function formatKg(kg: number): string {
  if (kg >= 1000) {
    const tonnes = kg / 1000;
    return `~${tonnes.toLocaleString("en-CA", { maximumFractionDigits: tonnes < 10 ? 1 : 0 })} t`;
  }
  if (kg < 1) return `~${kg.toLocaleString("en-CA", { maximumFractionDigits: 1 })} kg`;
  return `~${Math.round(kg).toLocaleString("en-CA")} kg`;
}

// Below this a figure rounds to "~0 kg" or reads as a rounding error, so we hide it.
export function hasImpact(kg: number): boolean {
  return kg >= 0.5;
}

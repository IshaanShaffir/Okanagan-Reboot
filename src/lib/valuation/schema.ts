import { z } from "zod";
import { DecodedVehicleSchema } from "../vin/schema";
import { ConfidenceSchema } from "../parts/schema";

// Contract for the valuation route (#35): sell the vehicle whole, part it out, or
// scrap it — with every number that feeds the comparison exposed, so the valuation
// page (#36) can show the math instead of a bare verdict.
//
// Split of responsibilities:
//   the model  → what it can reason about from the vehicle (resale, scrap, hours)
//   our code   → arithmetic (parts total from the cached list, costs, net, winner)

const MAX_REASONABLE_CAD = 500_000;

/** How beaten-up the vehicle is. Structured, so the model gets a consistent signal. */
export const DamageLevelSchema = z.enum([
  "none",
  "light",
  "moderate",
  "heavy",
  "non_runner",
]);

export const ValuationRequestSchema = z
  .object({
    /** Preferred: lets us decode the vehicle and reuse its cached parts list. */
    vin: z
      .string()
      .trim()
      .length(17)
      .regex(/^[A-HJ-NPR-Z0-9]+$/i)
      .optional(),
    /** Fallback when there's no VIN. Parts value can't be computed from this alone. */
    vehicle: z
      .object({
        year: z.number().int().min(1950).max(new Date().getFullYear() + 2),
        make: z.string().trim().min(1).max(60),
        model: z.string().trim().min(1).max(60),
        trim: z.string().trim().max(60).nullish(),
      })
      .optional(),
    odometer_km: z.number().int().min(0).max(2_000_000),
    damage: DamageLevelSchema.default("none"),
    /** Free text to colour the damage level, e.g. "rear quarter panel caved in". */
    damage_notes: z.string().trim().max(500).nullish(),
  })
  .refine((request) => request.vin !== undefined || request.vehicle !== undefined, {
    message: "Provide either a vin or a vehicle (year, make, model)",
    path: ["vin"],
  });

// ---------------------------------------------------------------------------
// What the model is asked for
// ---------------------------------------------------------------------------

const MoneyRange = z.object({
  price_min: z.number().int().min(0).max(MAX_REASONABLE_CAD),
  price_max: z.number().int().min(0).max(MAX_REASONABLE_CAD),
  rationale: z.string().trim().min(1).max(400),
});

/**
 * Illustrative comparables — the "based on data" part of the estimate, and what
 * makes the numbers arguable rather than oracular. Not scraped listings.
 */
export const ComparablesSchema = z
  .array(
    z.object({
      description: z.string().trim().min(1).max(140),
      price_cad: z.number().int().min(0).max(MAX_REASONABLE_CAD),
      note: z.string().trim().max(200).nullable(),
    })
  )
  .min(1)
  .max(4);

/**
 * The plain object form, with no `.refine()` rules. `z.toJSONSchema()` can only
 * express this much, so it's what gets sent to the model for constrained decoding;
 * AiValuationSchema below adds the cross-field rules that Zod checks afterwards.
 */
export const AiValuationObjectSchema = z.object({
  /** Private-sale price for the vehicle as it stands, in whole CAD. */
  whole_vehicle: MoneyRange,
  scrap: MoneyRange.extend({
    /** Scrap is priced by weight, so the model's weight estimate is shown too. */
    estimated_weight_kg: z.number().int().min(100).max(10_000),
  }),
  parting_out: z.object({
    /** Hours to pull, clean, photograph and list the sellable parts. */
    labour_hours: z.number().min(0).max(300),
    /** How long the parts realistically take to sell. */
    storage_months: z.number().min(0).max(36),
    /** Tipping fees, fluid disposal, hauling the shell away. */
    disposal_cost_cad: z.number().int().min(0).max(10_000),
    rationale: z.string().trim().min(1).max(400),
  }),
  comparables: ComparablesSchema,
  confidence: ConfidenceSchema,
});

export const AiValuationSchema = AiValuationObjectSchema.refine(
  (v) => v.whole_vehicle.price_min <= v.whole_vehicle.price_max,
  {
    message: "whole_vehicle.price_min must be ≤ price_max",
    path: ["whole_vehicle", "price_max"],
  }
).refine((v) => v.scrap.price_min <= v.scrap.price_max, {
  message: "scrap.price_min must be ≤ price_max",
  path: ["scrap", "price_max"],
});

// ---------------------------------------------------------------------------
// What the route returns
// ---------------------------------------------------------------------------

/** Where the parts total came from, so the UI can be honest about it. */
export const PartsSourceSchema = z.enum(["cached", "generated", "unavailable"]);

export const ValuationOptionKeySchema = z.enum(["whole", "parts", "scrap"]);

export const ValuationResponseSchema = z.object({
  vin: z.string().length(17).nullable(),
  vehicle: DecodedVehicleSchema.nullable(),
  odometer_km: z.number().int(),
  damage: DamageLevelSchema,

  options: z.object({
    whole: z.object({
      revenue_cents_min: z.number().int(),
      revenue_cents_max: z.number().int(),
      /** Midpoint of the range; selling whole carries no costs we model. */
      net_cents: z.number().int(),
      rationale: z.string(),
    }),
    parts: z.object({
      /** Sum of the cached parts list's price midpoints — not a model guess. */
      parts_value_cents: z.number().int(),
      listing_count: z.number().int(),
      parts_source: PartsSourceSchema,
      /** Share of the listed parts assumed to sell (#36). */
      sell_through: z.number().min(0).max(1),
      /** parts_value × sell_through: what actually comes in. */
      parts_revenue_cents: z.number().int(),
      labour_hours: z.number(),
      labour_cost_cents: z.number().int(),
      storage_months: z.number(),
      storage_cost_cents: z.number().int(),
      disposal_cost_cents: z.number().int(),
      /** The stripped shell still goes to the scrapper, so it earns here too. */
      shell_scrap_cents: z.number().int(),
      /**
       * parts_revenue − labour − storage − disposal + shell_scrap.
       * Can go negative, and that's a real answer: don't part this one out.
       */
      net_cents: z.number().int(),
      rationale: z.string(),
    }),
    scrap: z.object({
      revenue_cents_min: z.number().int(),
      revenue_cents_max: z.number().int(),
      net_cents: z.number().int(),
      estimated_weight_kg: z.number().int(),
      rationale: z.string(),
    }),
  }),

  /** Highest net of the three. `parts` is skipped when its value is unavailable. */
  recommendation: ValuationOptionKeySchema,
  assumptions: z.object({
    labour_rate_cents_per_hour: z.number().int(),
    storage_cents_per_month: z.number().int(),
  }),
  comparables: ComparablesSchema,
  confidence: ConfidenceSchema,
  generated_at: z.iso.datetime(),
});

export type DamageLevel = z.infer<typeof DamageLevelSchema>;
export type ValuationRequest = z.infer<typeof ValuationRequestSchema>;
export type AiValuation = z.infer<typeof AiValuationSchema>;
export type PartsSource = z.infer<typeof PartsSourceSchema>;
export type ValuationOptionKey = z.infer<typeof ValuationOptionKeySchema>;
export type ValuationResponse = z.infer<typeof ValuationResponseSchema>;

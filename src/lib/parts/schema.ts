import { z } from "zod";
import { DecodedVehicleSchema } from "../vin/schema";
import { PART_CATEGORIES } from "./categories";

// Contract for AI-suggested parts (#13).
// Shared by the AI parts route (#25), which must validate model output against it,
// and the seller review screen (#20), which can build against `mock/` until #25 exists.
//
// Everything in here is AI-SUGGESTED, NOT VERIFIED inventory — any screen showing it
// must use <AiNoticeBanner />.

const MIN_YEAR = 1950;
const MAX_YEAR = new Date().getFullYear() + 2; // allow next model year

export const ConfidenceSchema = z.enum(["high", "medium", "low"]);

export const SuggestedPartSchema = z
  .object({
    /** Human-readable part name, e.g. "Driver-side headlight assembly". */
    name: z.string().trim().min(1).max(120),
    /** One of the 50 categories from #12. */
    category: z.enum(PART_CATEGORIES),
    /** Suggested used price range in whole Canadian dollars. #21 converts to cents. */
    price_min: z.number().int().nonnegative(),
    price_max: z.number().int().nonnegative(),
    /** Model years this part likely fits (same make/model). */
    fit_year_min: z.number().int().min(MIN_YEAR).max(MAX_YEAR),
    fit_year_max: z.number().int().min(MIN_YEAR).max(MAX_YEAR),
    /** How sure the AI is that this vehicle has this part and the fit/price are right. */
    confidence: ConfidenceSchema,
    /** Short caveat for the seller, e.g. "Check trim — LX and EX headlights differ". */
    notes: z.string().trim().max(300).nullable(),
  })
  .refine((p) => p.price_min <= p.price_max, {
    message: "price_min must be ≤ price_max",
    path: ["price_max"],
  })
  .refine((p) => p.fit_year_min <= p.fit_year_max, {
    message: "fit_year_min must be ≤ fit_year_max",
    path: ["fit_year_max"],
  });

/** Response of the AI parts route; also what gets cached in `ai_cache.parts_json`. */
export const AiPartsResponseSchema = z.object({
  vin: z.string().length(17),
  vehicle: DecodedVehicleSchema,
  parts: z.array(SuggestedPartSchema).min(1).max(60),
  generated_at: z.iso.datetime(),
});

export type Confidence = z.infer<typeof ConfidenceSchema>;
export type SuggestedPart = z.infer<typeof SuggestedPartSchema>;
export type AiPartsResponse = z.infer<typeof AiPartsResponseSchema>;

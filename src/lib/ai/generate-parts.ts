import { GoogleGenAI, Type, type Content, type Schema } from "@google/genai";
import { z, ZodError } from "zod";
import type { DecodedVehicle } from "../vin/schema";
import { SuggestedPartSchema, AiPartsResponseSchema, type AiPartsResponse } from "../parts/schema";
import { PART_CATEGORIES } from "../parts/categories";

// Confirmed available via models.list() against a real API key on 2026-11-28.
// There's no "latest" rolling alias on this API/account — pin to a real model
// and bump it by hand when a newer flash tier becomes the obvious default.
const DEFAULT_MODEL = "gemini-3.8-flash";
const MAX_ATTEMPTS = 2;

const GeneratedPartsSchema = z.object({
  parts: z.array(SuggestedPartSchema).min(1).max(60),
});

const PART_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    // Deliberately not a schema `enum` of all 50 categories: Gemini's constrained
    // decoder can throw "too many states for serving" with a large enum repeated
    // per array item (confirmed against a real key). The prompt already spells
    // out the exact allowed list; Zod (SuggestedPartSchema) + the retry loop
    // below reject anything that doesn't match it.
    category: { type: Type.STRING, description: "One of the exact category names listed in the prompt." },
    price_min: { type: Type.INTEGER },
    price_max: { type: Type.INTEGER },
    fit_year_min: { type: Type.INTEGER },
    fit_year_max: { type: Type.INTEGER },
    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
    notes: { type: Type.STRING, nullable: true },
  },
  required: [
    "name",
    "category",
    "price_min",
    "price_max",
    "fit_year_min",
    "fit_year_max",
    "confidence",
    "notes",
  ],
};

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    // No minItems/maxItems here: Gemini's constrained decoder can throw "too
    // many states for serving" on a nested array with length bounds (confirmed
    // against a real key). Zod (GeneratedPartsSchema, min(1).max(60)) enforces
    // the actual bounds downstream and triggers the retry loop if violated.
    parts: {
      type: Type.ARRAY,
      items: PART_RESPONSE_SCHEMA,
    },
  },
  required: ["parts"],
};

function buildPrompt(vehicle: DecodedVehicle): string {
  return [
    `Vehicle: ${vehicle.year ?? "unknown year"} ${vehicle.make ?? ""} ${vehicle.model ?? ""} ${vehicle.trim ?? ""}`.trim(),
    `Engine: ${vehicle.engine ?? "unknown"}`,
    `Transmission: ${vehicle.transmission ?? "unknown"}`,
    `Body: ${vehicle.body ?? "unknown"}`,
    "",
    "This vehicle is being parted out at a salvage yard. Suggest a realistic inventory of parts worth listing individually for resale, based on what a vehicle like this typically has.",
    "",
    `Every part's "category" must be exactly one of these ${PART_CATEGORIES.length} categories, verbatim, with no new categories: ${PART_CATEGORIES.join(", ")}.`,
    "",
    "For each part give: name, category, a realistic used price_min/price_max in whole CAD dollars (price_min <= price_max), fit_year_min/fit_year_max (the model years this exact part likely fits, fit_year_min <= fit_year_max), a confidence level (high/medium/low) in whether this vehicle has this part and the price/fit are right, and a short note for the seller or null.",
  ].join("\n");
}

function describeError(error: unknown): string {
  return error instanceof ZodError ? error.message : String(error);
}

export async function generateParts(
  client: GoogleGenAI,
  vin: string,
  vehicle: DecodedVehicle
): Promise<AiPartsResponse> {
  const model = process.env.GEMINI_MODEL ?? DEFAULT_MODEL;
  const contents: Content[] = [{ role: "user", parts: [{ text: buildPrompt(vehicle) }] }];

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await client.models.generateContent({
      model,
      contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    const text = response.text ?? "";

    try {
      const parsed = JSON.parse(text);
      const { parts } = GeneratedPartsSchema.parse(parsed);
      return AiPartsResponseSchema.parse({
        vin,
        vehicle,
        parts,
        generated_at: new Date().toISOString(),
      });
    } catch (error) {
      lastError = error;

      if (attempt < MAX_ATTEMPTS) {
        // Corrective retry: hand the model its own invalid response back, tell it
        // what was wrong, and ask it to try again. More reliable than a blind
        // re-ask from scratch, since it sees exactly what it got wrong.
        contents.push({ role: "model", parts: [{ text }] });
        contents.push({
          role: "user",
          parts: [
            {
              text: `That response didn't match the required shape: ${describeError(
                error
              )}. Respond again with corrected JSON matching the schema exactly.`,
            },
          ],
        });
      }
    }
  }

  throw new Error(`AI parts generation failed after ${MAX_ATTEMPTS} attempts: ${describeError(lastError)}`);
}

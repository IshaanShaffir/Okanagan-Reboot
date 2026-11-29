import "server-only";
import { z } from "zod";
import type { ChatClient } from "./client";
import { completeStructured } from "./structured";
import {
  AiValuationObjectSchema,
  AiValuationSchema,
  type AiValuation,
  type DamageLevel,
} from "../valuation/schema";

// The judgement half of a valuation (#35): what a vehicle like this sells for whole,
// what the shell is worth as scrap, and how much work parting it out takes. The
// parts total is NOT asked for — it's summed from the cached parts list so the
// valuation can't contradict what the seller already reviewed.

const DEFAULT_MODEL = "glm-5.3-flash";
// Four short rationales plus a few comparables; nothing like the parts list's length.
const MAX_OUTPUT_TOKENS = 1_500;
// Same reason as generate-parts: without this, glm-5.3-flash spends its budget
// thinking and sometimes returns no content.
const REASONING_EFFORT = "low";

const RESPONSE_JSON_SCHEMA = z.toJSONSchema(AiValuationObjectSchema, {
  target: "draft-7",
}) as Record<string, unknown>;

const SYSTEM_PROMPT = [
  "You are a vehicle appraiser and salvage buyer working in the Okanagan, British Columbia.",
  "You price vehicles the way a working buyer does: from the specific vehicle's year, trim, drivetrain, mileage and condition, against what comparable units actually trade for locally.",
  "All figures are Canadian dollars.",
  "Respond with a single JSON object and nothing else: no prose, no markdown, no code fences.",
].join(" ");

const DAMAGE_DESCRIPTION: Record<DamageLevel, string> = {
  none: "No notable damage; straight and complete.",
  light: "Light damage: scuffs, dents or a cracked lens. Drives fine.",
  moderate: "Moderate damage: one panel or corner needs replacing. Still drives.",
  heavy: "Heavy damage: structural or multi-panel. Not road-worthy as-is.",
  non_runner: "Does not run. Towed, not driven.",
};

export interface ValuationPromptInput {
  /** e.g. "2015 HONDA Civic LX". */
  vehicleDescription: string;
  engine: string | null;
  transmission: string | null;
  body: string | null;
  odometerKm: number;
  damage: DamageLevel;
  damageNotes: string | null;
  /** Context from the cached parts list, when we have one. */
  parts: { count: number; totalCad: number } | null;
}

export function buildValuationPrompt(input: ValuationPromptInput): string {
  const lines = [
    `Vehicle: ${input.vehicleDescription}`,
    `Engine: ${input.engine ?? "unknown"}`,
    `Transmission: ${input.transmission ?? "unknown"}`,
    `Body: ${input.body ?? "unknown"}`,
    `Odometer: ${input.odometerKm.toLocaleString("en-CA")} km`,
    `Condition: ${DAMAGE_DESCRIPTION[input.damage]}`,
  ];

  if (input.damageNotes) {
    lines.push(`Seller's notes on condition: ${input.damageNotes}`);
  }

  lines.push(
    "",
    "The owner is deciding between selling it whole, parting it out, and scrapping it."
  );

  if (input.parts) {
    lines.push(
      `A parts inventory for this vehicle has already been valued at roughly $${input.parts.totalCad.toLocaleString(
        "en-CA"
      )} across ${input.parts.count} sellable parts. Do NOT re-estimate that total — it is calculated elsewhere. Use it only as context for how long the parts would take to pull and sell.`
    );
  }

  lines.push(
    "",
    "Estimate, for this specific vehicle:",
    "1. whole_vehicle — a realistic private-sale price range as it stands, with a one-or-two-sentence rationale naming the factors that moved the number (mileage, trim, drivetrain, condition, local demand).",
    "2. scrap — what a BC scrap yard would pay for the complete shell, plus your estimate of its curb weight in kg. State the per-tonne rate you are using in the rationale so the number can be checked.",
    "3. parting_out — labour_hours to pull, clean, photograph and list the sellable parts; storage_months before most of them sell; disposal_cost_cad for fluids, tyres and hauling the shell. Rationale should say what drives the hours.",
    "4. comparables — one to four genuinely comparable units with a price each, as the evidence behind your whole-vehicle figure. Say in each note how it differs from this vehicle. These are illustrative recollections of the market, not live listings; do not invent specific sellers, URLs or dates.",
    "5. confidence — high, medium or low, for the estimate overall.",
    "",
    "Prices are whole dollars. Keep every price_min ≤ price_max.",
    `Required JSON shape: ${JSON.stringify(RESPONSE_JSON_SCHEMA)}`
  );

  return lines.join("\n");
}

export interface GenerateValuationOptions {
  /** Injected in tests so backoff doesn't actually wait. */
  sleep?: (ms: number) => Promise<void>;
}

export async function generateValuation(
  client: ChatClient,
  input: ValuationPromptInput,
  { sleep }: GenerateValuationOptions = {}
): Promise<AiValuation> {
  return completeStructured({
    client,
    model: process.env.OPENCODE_MODEL || DEFAULT_MODEL,
    system: SYSTEM_PROMPT,
    prompt: buildValuationPrompt(input),
    schemaName: "vehicle_valuation",
    jsonSchema: RESPONSE_JSON_SCHEMA,
    validate: (value) => AiValuationSchema.parse(value),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    reasoningEffort: REASONING_EFFORT,
    sleep,
  });
}

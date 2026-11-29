import { z, ZodError } from "zod";
import type { DecodedVehicle } from "../vin/schema";
import { SuggestedPartSchema, AiPartsResponseSchema, type AiPartsResponse } from "../parts/schema";
import { PART_CATEGORIES } from "../parts/categories";
import { AiProviderError, type ChatClient, type ChatMessage } from "./client";

// OpenCode Go model. Lighter/faster tier; override with OPENCODE_MODEL.
const DEFAULT_MODEL = "glm-5.3-flash";

// Shape-correction attempts: if the model's JSON fails the #13 contract, hand it
// back the error and ask again.
const MAX_SHAPE_ATTEMPTS = 2;
// Transient-failure attempts per model call (overload, rate limit, timeout).
const MAX_TRANSIENT_ATTEMPTS = 3;
const BACKOFF_MS = [1_000, 3_000];
// A single call that hasn't answered by now is treated as failed and retried.
// glm-5.3-flash writes ~95 tokens/s; a 15–20 part list is ~1k tokens (~10–15s).
const CALL_TIMEOUT_MS = 40_000;
// Stay inside the route's maxDuration (60s).
const TOTAL_BUDGET_MS = 55_000;
// Ask for a focused list: unprompted, the model lists 50+ parts and takes ~30s.
const TARGET_PARTS = "15 to 20";
const MAX_REQUESTED_PARTS = 25;
// Safety cap on output length (a 25-part list is well under this).
const MAX_OUTPUT_TOKENS = 4_000;
// Without this, glm-5.3-flash sometimes "thinks" for ~2k tokens first: slower,
// and occasionally runs out of budget before writing any content. Measured:
// default 16–19s, low 6–12s, same quality list.
const REASONING_EFFORT = "low";

const GeneratedPartsSchema = z.object({
  parts: z.array(SuggestedPartSchema).min(1).max(60),
});

// Sent as response_format.json_schema. Tighter than the #13 contract (max 25
// instead of 60) so constrained decoding keeps the list short; Zod still validates
// against the full contract. `.refine` rules (min <= max) can't be expressed in
// JSON Schema, so Zod enforces those after parsing.
const RESPONSE_JSON_SCHEMA = z.toJSONSchema(
  z.object({ parts: z.array(SuggestedPartSchema).min(1).max(MAX_REQUESTED_PARTS) }),
  { target: "draft-7" }
) as Record<string, unknown>;

const SYSTEM_PROMPT = [
  "You are an experienced auto-salvage parts specialist in the Okanagan, British Columbia.",
  'Respond with a single JSON object of the form {"parts": [...]} and nothing else: no prose, no markdown, no code fences.',
].join(" ");

function buildPrompt(vehicle: DecodedVehicle): string {
  return [
    `Vehicle: ${vehicle.year ?? "unknown year"} ${vehicle.make ?? ""} ${vehicle.model ?? ""} ${vehicle.trim ?? ""}`.trim(),
    `Engine: ${vehicle.engine ?? "unknown"}`,
    `Transmission: ${vehicle.transmission ?? "unknown"}`,
    `Body: ${vehicle.body ?? "unknown"}`,
    "",
    `This vehicle is being parted out at a salvage yard. Suggest the ${TARGET_PARTS} parts most worth listing individually for resale (highest value and demand first), based on what a vehicle like this typically has. Do not list more than ${MAX_REQUESTED_PARTS}.`,
    "",
    `Every part's "category" must be exactly one of these ${PART_CATEGORIES.length} categories, verbatim, with no new categories: ${PART_CATEGORIES.join(", ")}.`,
    "",
    "For each part give: name, category, a realistic used price_min/price_max in whole CAD dollars (price_min <= price_max), fit_year_min/fit_year_max (the model years this exact part likely fits, fit_year_min <= fit_year_max), a confidence level (high/medium/low) in whether this vehicle has this part and the price/fit are right, and a short note for the seller or null.",
    "",
    `Required JSON shape: ${JSON.stringify(RESPONSE_JSON_SCHEMA)}`,
  ].join("\n");
}

function describeError(error: unknown): string {
  return error instanceof ZodError ? error.message : String(error);
}

// Some models still wrap JSON in ```json fences despite instructions.
function stripCodeFences(text: string): string {
  const match = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : text;
}

export interface GeneratePartsOptions {
  /** Injected in tests so backoff doesn't actually wait. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** One model call, retried on transient provider failures with backoff. */
async function completeWithRetry(
  client: ChatClient,
  model: string,
  messages: ChatMessage[],
  sessionId: string,
  deadline: number,
  sleep: (ms: number) => Promise<void>
): Promise<string> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_TRANSIENT_ATTEMPTS; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 1_000) break;

    try {
      return await client.complete({
        model,
        messages,
        jsonSchema: { name: "parts_inventory", schema: RESPONSE_JSON_SCHEMA },
        maxTokens: MAX_OUTPUT_TOKENS,
        reasoningEffort: REASONING_EFFORT,
        sessionId,
        signal: AbortSignal.timeout(Math.min(CALL_TIMEOUT_MS, remaining)),
      });
    } catch (error) {
      lastError = error;
      const retryable = error instanceof AiProviderError && error.retryable;
      if (!retryable || attempt === MAX_TRANSIENT_ATTEMPTS) throw error;

      const base = BACKOFF_MS[attempt - 1] ?? BACKOFF_MS[BACKOFF_MS.length - 1];
      const wait = base + Math.floor(Math.random() * 500);
      if (Date.now() + wait >= deadline) throw error;
      await sleep(wait);
    }
  }

  throw lastError ?? new AiProviderError("AI request ran out of time", null, true);
}

export async function generateParts(
  client: ChatClient,
  vin: string,
  vehicle: DecodedVehicle,
  { sleep = defaultSleep }: GeneratePartsOptions = {}
): Promise<AiPartsResponse> {
  const model = process.env.OPENCODE_MODEL || DEFAULT_MODEL;
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  // One OpenCode session per generation, shared by its retries.
  const sessionId = crypto.randomUUID();
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: buildPrompt(vehicle) },
  ];

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_SHAPE_ATTEMPTS; attempt++) {
    const text = await completeWithRetry(client, model, messages, sessionId, deadline, sleep);

    try {
      const parsed = JSON.parse(stripCodeFences(text));
      const { parts } = GeneratedPartsSchema.parse(parsed);
      return AiPartsResponseSchema.parse({
        vin,
        vehicle,
        parts,
        generated_at: new Date().toISOString(),
      });
    } catch (error) {
      lastError = error;

      if (attempt < MAX_SHAPE_ATTEMPTS) {
        // Corrective retry: show the model its invalid output and what was wrong.
        messages.push({ role: "assistant", content: text });
        messages.push({
          role: "user",
          content: `That response didn't match the required shape: ${describeError(
            error
          )}. Respond again with corrected JSON matching the schema exactly.`,
        });
      }
    }
  }

  throw new Error(
    `AI parts generation failed after ${MAX_SHAPE_ATTEMPTS} attempts: ${describeError(lastError)}`
  );
}

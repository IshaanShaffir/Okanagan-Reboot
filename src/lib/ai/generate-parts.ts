import Anthropic from "@anthropic-ai/sdk";
import { z, ZodError } from "zod";
import type { DecodedVehicle } from "../vin/schema";
import { SuggestedPartSchema, AiPartsResponseSchema, type AiPartsResponse } from "../parts/schema";
import { PART_CATEGORIES } from "../parts/categories";

const DEFAULT_MODEL = "claude-haiku-5-5";
const MAX_ATTEMPTS = 2;

const GeneratedPartsSchema = z.object({
  parts: z.array(SuggestedPartSchema).min(1).max(60),
});

const SUGGEST_PARTS_TOOL: Anthropic.Tool = {
  name: "suggest_parts",
  description: "Return the structured list of parts likely salvageable from this vehicle.",
  input_schema: {
    type: "object",
    properties: {
      parts: {
        type: "array",
        minItems: 1,
        maxItems: 60,
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            category: { type: "string", enum: [...PART_CATEGORIES] },
            price_min: { type: "integer", minimum: 0 },
            price_max: { type: "integer", minimum: 0 },
            fit_year_min: { type: "integer" },
            fit_year_max: { type: "integer" },
            confidence: { type: "string", enum: ["high", "medium", "low"] },
            notes: { type: ["string", "null"] },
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
        },
      },
    },
    required: ["parts"],
  },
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
    "",
    "Call the suggest_parts tool with your answer.",
  ].join("\n");
}

function describeError(error: unknown): string {
  return error instanceof ZodError ? error.message : String(error);
}

export async function generateParts(
  client: Anthropic,
  vin: string,
  vehicle: DecodedVehicle
): Promise<AiPartsResponse> {
  const model = process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL;
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: buildPrompt(vehicle) }];

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await client.messages.create({
      model,
      max_tokens: 4096,
      tools: [SUGGEST_PARTS_TOOL],
      tool_choice: { type: "tool", name: "suggest_parts" },
      messages,
    });

    const toolUse = response.content.find(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
    );

    if (toolUse) {
      try {
        const { parts } = GeneratedPartsSchema.parse(toolUse.input);
        return AiPartsResponseSchema.parse({
          vin,
          vehicle,
          parts,
          generated_at: new Date().toISOString(),
        });
      } catch (error) {
        lastError = error;
      }
    } else {
      lastError = new Error("Claude did not call the suggest_parts tool");
    }

    if (attempt < MAX_ATTEMPTS) {
      // Corrective retry: hand the model its own invalid call back, tell it what
      // was wrong, and ask it to call the tool again. More reliable than a blind
      // re-ask from scratch, since it sees exactly what it got wrong.
      messages.push({
        role: "assistant",
        content: response.content as unknown as Anthropic.MessageParam["content"],
      });
      messages.push({
        role: "user",
        content: toolUse
          ? [
              {
                type: "tool_result",
                tool_use_id: toolUse.id,
                is_error: true,
                content: `Your suggest_parts call didn't match the required shape: ${describeError(
                  lastError
                )}. Call suggest_parts again, fixing this.`,
              },
            ]
          : "You must call the suggest_parts tool with your answer.",
      });
    }
  }

  throw new Error(`AI parts generation failed after ${MAX_ATTEMPTS} attempts: ${describeError(lastError)}`);
}

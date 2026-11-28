import { describe, expect, it, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { generateParts } from "./generate-parts";
import type { DecodedVehicle } from "../vin/schema";

const VIN = "19XFB2F59FE000001";

const VEHICLE: DecodedVehicle = {
  vin: VIN,
  year: 2015,
  make: "HONDA",
  model: "Civic",
  trim: "LX",
  engine: "1.8L 4-cyl",
  transmission: "CVT",
  body: "Sedan/Saloon",
};

const VALID_PART = {
  name: "Alternator",
  category: "Alternator",
  price_min: 60,
  price_max: 120,
  fit_year_min: 2012,
  fit_year_max: 2015,
  confidence: "high" as const,
  notes: null,
};

function toolUseResponse(input: unknown, id = "toolu_1") {
  return {
    content: [{ type: "tool_use", id, name: "suggest_parts", input }],
  };
}

function textOnlyResponse() {
  return { content: [{ type: "text", text: "Sure, here are some parts..." }] };
}

function fakeClient(...responses: unknown[]): Anthropic {
  const create = vi.fn();
  responses.forEach((response) => create.mockResolvedValueOnce(response));
  return { messages: { create } } as unknown as Anthropic;
}

describe("generateParts", () => {
  it("returns a validated AiPartsResponse on a clean tool call", async () => {
    const client = fakeClient(toolUseResponse({ parts: [VALID_PART] }));

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.vin).toBe(VIN);
    expect(result.vehicle).toEqual(VEHICLE);
    expect(result.parts).toEqual([VALID_PART]);
    expect(() => new Date(result.generated_at).toISOString()).not.toThrow();
  });

  it("calls messages.create with the model from ANTHROPIC_MODEL", async () => {
    vi.stubEnv("ANTHROPIC_MODEL", "claude-test-model");
    const client = fakeClient(toolUseResponse({ parts: [VALID_PART] }));

    await generateParts(client, VIN, VEHICLE);

    expect(client.messages.create).toHaveBeenCalledWith(
      expect.objectContaining({ model: "claude-test-model" })
    );
    vi.unstubAllEnvs();
  });

  it("retries once when the tool input fails Zod validation, then succeeds", async () => {
    const client = fakeClient(
      toolUseResponse({ parts: [{ ...VALID_PART, category: "Not A Real Category" }] }),
      toolUseResponse({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.parts).toEqual([VALID_PART]);
    expect(client.messages.create).toHaveBeenCalledTimes(2);
  });

  it("retries once when Claude doesn't call the tool at all", async () => {
    const client = fakeClient(textOnlyResponse(), toolUseResponse({ parts: [VALID_PART] }));

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.parts).toEqual([VALID_PART]);
    expect(client.messages.create).toHaveBeenCalledTimes(2);
  });

  it("throws after exhausting retries on repeated invalid output", async () => {
    const client = fakeClient(
      toolUseResponse({ parts: [] }), // fails min(1)
      toolUseResponse({ parts: [] })
    );

    await expect(generateParts(client, VIN, VEHICLE)).rejects.toThrow(
      /AI parts generation failed after 2 attempts/
    );
    expect(client.messages.create).toHaveBeenCalledTimes(2);
  });

  it("rejects a part whose price_min exceeds price_max even if the tool call is well-formed", async () => {
    const client = fakeClient(
      toolUseResponse({ parts: [{ ...VALID_PART, price_min: 200, price_max: 100 }] }),
      toolUseResponse({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.parts).toEqual([VALID_PART]);
    expect(client.messages.create).toHaveBeenCalledTimes(2);
  });
});

import { describe, expect, it, vi } from "vitest";
import type { GoogleGenAI } from "@google/genai";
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

function jsonResponse(body: unknown) {
  return { text: JSON.stringify(body) };
}

function fakeClient(...responses: unknown[]): GoogleGenAI {
  const generateContent = vi.fn();
  responses.forEach((response) => generateContent.mockResolvedValueOnce(response));
  return { models: { generateContent } } as unknown as GoogleGenAI;
}

describe("generateParts", () => {
  it("returns a validated AiPartsResponse on a clean response", async () => {
    const client = fakeClient(jsonResponse({ parts: [VALID_PART] }));

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.vin).toBe(VIN);
    expect(result.vehicle).toEqual(VEHICLE);
    expect(result.parts).toEqual([VALID_PART]);
    expect(() => new Date(result.generated_at).toISOString()).not.toThrow();
  });

  it("calls generateContent with the model from GEMINI_MODEL", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-test-model");
    const client = fakeClient(jsonResponse({ parts: [VALID_PART] }));

    await generateParts(client, VIN, VEHICLE);

    expect(client.models.generateContent).toHaveBeenCalledWith(
      expect.objectContaining({ model: "gemini-test-model" })
    );
    vi.unstubAllEnvs();
  });

  it("retries once when the response fails Zod validation, then succeeds", async () => {
    const client = fakeClient(
      jsonResponse({ parts: [{ ...VALID_PART, category: "Not A Real Category" }] }),
      jsonResponse({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.parts).toEqual([VALID_PART]);
    expect(client.models.generateContent).toHaveBeenCalledTimes(2);
  });

  it("retries once when the response isn't valid JSON at all", async () => {
    const client = fakeClient(
      { text: "Sure, here are some parts..." },
      jsonResponse({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.parts).toEqual([VALID_PART]);
    expect(client.models.generateContent).toHaveBeenCalledTimes(2);
  });

  it("throws after exhausting retries on repeated invalid output", async () => {
    const client = fakeClient(
      jsonResponse({ parts: [] }), // fails min(1)
      jsonResponse({ parts: [] })
    );

    await expect(generateParts(client, VIN, VEHICLE)).rejects.toThrow(
      /AI parts generation failed after 2 attempts/
    );
    expect(client.models.generateContent).toHaveBeenCalledTimes(2);
  });

  it("rejects a part whose price_min exceeds price_max even though the JSON schema can't express that", async () => {
    const client = fakeClient(
      jsonResponse({ parts: [{ ...VALID_PART, price_min: 200, price_max: 100 }] }),
      jsonResponse({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE);

    expect(result.parts).toEqual([VALID_PART]);
    expect(client.models.generateContent).toHaveBeenCalledTimes(2);
  });
});

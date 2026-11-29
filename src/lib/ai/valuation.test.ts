import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { AiProviderError, type ChatClient } from "./client";
import { buildValuationPrompt, generateValuation } from "./valuation";
import type { ValuationPromptInput } from "./valuation";

const input: ValuationPromptInput = {
  vehicleDescription: "2015 HONDA Civic LX",
  engine: "1.8L 4-cyl",
  transmission: "CVT",
  body: "Sedan/Saloon",
  odometerKm: 198000,
  damage: "light",
  damageNotes: "Cracked rear bumper cover.",
  parts: { count: 26, totalCad: 4180 },
};

const validValuation = {
  whole_vehicle: {
    price_min: 4000,
    price_max: 5200,
    rationale: "High km for the year but a desirable commuter.",
  },
  scrap: {
    price_min: 400,
    price_max: 600,
    estimated_weight_kg: 1300,
    rationale: "About 1.3 tonnes at roughly $350/tonne.",
  },
  parting_out: {
    labour_hours: 22,
    storage_months: 5,
    disposal_cost_cad: 250,
    rationale: "Common platform, parts turn over quickly.",
  },
  comparables: [
    { description: "2015 Civic LX, 185,000 km, clean", price_cad: 5400, note: "Lower km" },
  ],
  confidence: "medium",
};

function clientReturning(...responses: (string | Error)[]): ChatClient {
  const complete = vi.fn();
  for (const response of responses) {
    if (response instanceof Error) complete.mockRejectedValueOnce(response);
    else complete.mockResolvedValueOnce(response);
  }
  return { complete } as unknown as ChatClient;
}

const noSleep = () => Promise.resolve();

beforeEach(() => {
  delete process.env.OPENCODE_MODEL;
});

describe("buildValuationPrompt", () => {
  it("tells the model not to re-estimate the parts total it was given", () => {
    const prompt = buildValuationPrompt(input);
    expect(prompt).toContain("$4,180");
    expect(prompt).toContain("26 sellable parts");
    expect(prompt).toContain("Do NOT re-estimate that total");
  });

  it("omits the parts context entirely when there's no cached list", () => {
    const prompt = buildValuationPrompt({ ...input, parts: null });
    expect(prompt).not.toContain("already been valued");
    expect(prompt).not.toContain("re-estimate");
    expect(prompt).not.toContain("$4,180");
  });

  it("spells out the damage level and passes the seller's notes through", () => {
    const prompt = buildValuationPrompt(input);
    expect(prompt).toContain("Light damage");
    expect(prompt).toContain("Cracked rear bumper cover.");
  });

  it("asks for the scrap rate to be stated so the number can be checked", () => {
    expect(buildValuationPrompt(input)).toContain("per-tonne rate");
  });

  it("describes a non-runner differently from an undamaged car", () => {
    expect(buildValuationPrompt({ ...input, damage: "non_runner" })).toContain(
      "Does not run"
    );
    expect(buildValuationPrompt({ ...input, damage: "none" })).toContain(
      "No notable damage"
    );
  });
});

describe("generateValuation", () => {
  it("returns a validated valuation", async () => {
    const client = clientReturning(JSON.stringify(validValuation));
    const result = await generateValuation(client, input, { sleep: noSleep });

    expect(result.whole_vehicle.price_max).toBe(5200);
    expect(result.scrap.estimated_weight_kg).toBe(1300);
    expect(result.parting_out.labour_hours).toBe(22);
    expect(result.comparables).toHaveLength(1);
  });

  it("uses OPENCODE_MODEL when set", async () => {
    process.env.OPENCODE_MODEL = "some-other-model";
    const client = clientReturning(JSON.stringify(validValuation));
    await generateValuation(client, input, { sleep: noSleep });

    expect(client.complete).toHaveBeenCalledWith(
      expect.objectContaining({ model: "some-other-model" })
    );
  });

  it("strips code fences the model adds anyway", async () => {
    const client = clientReturning(
      "```json\n" + JSON.stringify(validValuation) + "\n```"
    );
    const result = await generateValuation(client, input, { sleep: noSleep });
    expect(result.confidence).toBe("medium");
  });

  it("hands an invalid response back to the model and accepts the correction", async () => {
    const broken = {
      ...validValuation,
      // price_min > price_max: expressible in Zod, not in JSON Schema.
      whole_vehicle: { ...validValuation.whole_vehicle, price_min: 9000 },
    };
    const client = clientReturning(
      JSON.stringify(broken),
      JSON.stringify(validValuation)
    );

    const result = await generateValuation(client, input, { sleep: noSleep });
    expect(result.whole_vehicle.price_min).toBe(4000);
    expect(client.complete).toHaveBeenCalledTimes(2);

    // The retry must show the model its own output and the reason it failed.
    const retry = vi.mocked(client.complete).mock.calls[1][0];
    expect(retry.messages.at(-2)?.role).toBe("assistant");
    expect(retry.messages.at(-1)?.content).toContain("didn't match the required shape");
  });

  it("retries a non-JSON response once, then gives up", async () => {
    const client = clientReturning("I'd estimate about four thousand dollars.", "still not JSON");
    await expect(generateValuation(client, input, { sleep: noSleep })).rejects.toThrow(
      /failed after 2 attempts/
    );
    expect(client.complete).toHaveBeenCalledTimes(2);
  });

  it("retries a retryable provider error with the same session", async () => {
    const client = clientReturning(
      new AiProviderError("overloaded", 503, true),
      JSON.stringify(validValuation)
    );

    const result = await generateValuation(client, input, { sleep: noSleep });
    expect(result.confidence).toBe("medium");

    const calls = vi.mocked(client.complete).mock.calls;
    expect(calls[0][0].sessionId).toBe(calls[1][0].sessionId);
  });

  it("does not retry a permanent provider error", async () => {
    const client = clientReturning(new AiProviderError("bad key", 401, false));
    await expect(
      generateValuation(client, input, { sleep: noSleep })
    ).rejects.toThrow(/bad key/);
    expect(client.complete).toHaveBeenCalledTimes(1);
  });

  it("sends the JSON schema for constrained decoding", async () => {
    const client = clientReturning(JSON.stringify(validValuation));
    await generateValuation(client, input, { sleep: noSleep });

    const request = vi.mocked(client.complete).mock.calls[0][0];
    expect(request.jsonSchema?.name).toBe("vehicle_valuation");
    expect(request.jsonSchema?.schema).toMatchObject({
      properties: expect.objectContaining({ whole_vehicle: expect.anything() }),
    });
    // Load-bearing: without it the model spends its budget thinking (#68).
    expect(request.reasoningEffort).toBe("low");
  });
});

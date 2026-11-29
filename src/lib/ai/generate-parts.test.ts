import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { generateParts } from "./generate-parts";
import { AiProviderError, type ChatClient, type ChatRequest } from "./client";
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

const json = (body: unknown) => JSON.stringify(body);
const noSleep = () => Promise.resolve();

/** Each entry is either a response string or an error to throw. */
function fakeClient(...results: (string | Error)[]) {
  const complete = vi.fn<(request: ChatRequest) => Promise<string>>();
  for (const result of results) {
    if (result instanceof Error) complete.mockRejectedValueOnce(result);
    else complete.mockResolvedValueOnce(result);
  }
  return { client: { complete } satisfies ChatClient, complete };
}

const overloaded = () => new AiProviderError("AI request failed (503): high demand", 503, true);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("generateParts", () => {
  it("returns a validated AiPartsResponse on a clean response", async () => {
    const { client } = fakeClient(json({ parts: [VALID_PART] }));

    const result = await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    expect(result.vin).toBe(VIN);
    expect(result.vehicle).toEqual(VEHICLE);
    expect(result.parts).toEqual([VALID_PART]);
    expect(() => new Date(result.generated_at).toISOString()).not.toThrow();
  });

  it("defaults to glm-5.3-flash and sends the JSON schema", async () => {
    const { client, complete } = fakeClient(json({ parts: [VALID_PART] }));

    await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    const request = complete.mock.calls[0][0];
    expect(request.model).toBe("glm-5.3-flash");
    expect(request.jsonSchema?.name).toBe("parts_inventory");
    expect(request.signal).toBeInstanceOf(AbortSignal);
    expect(request.messages[0].role).toBe("system");
  });

  it("uses the model from OPENCODE_MODEL", async () => {
    vi.stubEnv("OPENCODE_MODEL", "kimi-k3");
    const { client, complete } = fakeClient(json({ parts: [VALID_PART] }));

    await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    expect(complete.mock.calls[0][0].model).toBe("kimi-k3");
  });

  it("accepts JSON wrapped in ```json code fences", async () => {
    const { client } = fakeClient("```json\n" + json({ parts: [VALID_PART] }) + "\n```");

    const result = await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    expect(result.parts).toEqual([VALID_PART]);
  });

  it("retries once when the response fails Zod validation, then succeeds", async () => {
    const { client, complete } = fakeClient(
      json({ parts: [{ ...VALID_PART, category: "Not A Real Category" }] }),
      json({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    expect(result.parts).toEqual([VALID_PART]);
    expect(complete).toHaveBeenCalledTimes(2);
    // The corrective retry shows the model its own bad output plus the error.
    const retryMessages = complete.mock.calls[1][0].messages;
    expect(retryMessages.at(-2)?.role).toBe("assistant");
    expect(retryMessages.at(-1)?.content).toMatch(/didn't match the required shape/);
    // Both calls belong to the same OpenCode session.
    expect(complete.mock.calls[0][0].sessionId).toBeTruthy();
    expect(complete.mock.calls[1][0].sessionId).toBe(complete.mock.calls[0][0].sessionId);
  });

  it("retries once when the response isn't valid JSON at all", async () => {
    const { client, complete } = fakeClient("Sure, here are some parts...", json({ parts: [VALID_PART] }));

    const result = await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    expect(result.parts).toEqual([VALID_PART]);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("rejects price_min > price_max (a rule JSON Schema can't express)", async () => {
    const { client, complete } = fakeClient(
      json({ parts: [{ ...VALID_PART, price_min: 200, price_max: 100 }] }),
      json({ parts: [VALID_PART] })
    );

    const result = await generateParts(client, VIN, VEHICLE, { sleep: noSleep });

    expect(result.parts).toEqual([VALID_PART]);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("throws after exhausting shape retries on repeated invalid output", async () => {
    const { client, complete } = fakeClient(json({ parts: [] }), json({ parts: [] }));

    await expect(generateParts(client, VIN, VEHICLE, { sleep: noSleep })).rejects.toThrow(
      /AI parts generation failed after 2 attempts/
    );
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("retries transient provider errors (e.g. 503 overload) with backoff, then succeeds", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(() => Promise.resolve());
    const { client, complete } = fakeClient(overloaded(), overloaded(), json({ parts: [VALID_PART] }));

    const result = await generateParts(client, VIN, VEHICLE, { sleep });

    expect(result.parts).toEqual([VALID_PART]);
    expect(complete).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls[1][0]).toBeGreaterThan(sleep.mock.calls[0][0]);
  });

  it("gives up after 3 transient failures and surfaces a retryable error", async () => {
    const { client, complete } = fakeClient(overloaded(), overloaded(), overloaded());

    const error = await generateParts(client, VIN, VEHICLE, { sleep: noSleep }).catch((e) => e);

    expect(error).toBeInstanceOf(AiProviderError);
    expect(error.retryable).toBe(true);
    expect(complete).toHaveBeenCalledTimes(3);
  });

  it("does not retry permanent provider errors (e.g. bad API key)", async () => {
    const { client, complete } = fakeClient(new AiProviderError("AI request failed (401)", 401, false));

    await expect(generateParts(client, VIN, VEHICLE, { sleep: noSleep })).rejects.toMatchObject({
      status: 401,
      retryable: false,
    });
    expect(complete).toHaveBeenCalledTimes(1);
  });
});

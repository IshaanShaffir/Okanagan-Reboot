import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  DecodedVehicleSchema,
  type DecodedVehicle,
} from "@/lib/vin/schema";
import { decodeVinFromNhtsa, InvalidVinError } from "@/lib/vin/decode";
import { AiPartsResponseSchema, type AiPartsResponse } from "@/lib/parts/schema";
import { generateParts } from "@/lib/ai/generate-parts";
import { generateValuation, type ValuationPromptInput } from "@/lib/ai/valuation";
import { AiProviderError, getAiClient } from "@/lib/ai/client";
import {
  ValuationRequestSchema,
  ValuationResponseSchema,
  type PartsSource,
  type ValuationResponse,
} from "@/lib/valuation/schema";
import { VALUATION_ASSUMPTIONS } from "@/lib/valuation/assumptions";
import {
  readCachedValuation,
  valuationCacheKey,
  writeCachedValuation,
} from "@/lib/valuation/cache";
import {
  computeOptions,
  pickRecommendation,
  sumPartsValueCents,
} from "@/lib/valuation/compute";

// A model call plus retries; the AI helpers keep themselves to ~55s.
export const maxDuration = 60;

/**
 * Valuations are cached per VIN *and per set of inputs* — the same car at 90,000 km
 * and at 300,000 km are different questions, so a VIN-only cache would serve one
 * seller's numbers to another. See src/lib/valuation/cache.ts.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  const parsed = ValuationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid valuation request" },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const vin = input.vin?.toUpperCase() ?? null;

  // ai_cache is system data: only the server (secret key) may touch it (#17).
  const supabase = createAdminClient();

  let vehicle: DecodedVehicle | null = null;
  let cachedParts: AiPartsResponse | null = null;
  let storedValuations: unknown = null;
  const cacheKey = valuationCacheKey(input);

  if (vin) {
    const { data: cached, error: cacheReadError } = await supabase
      .from("ai_cache")
      .select("decoded_json, parts_json, valuation_json")
      .eq("vin", vin)
      .maybeSingle();

    // A failed read here isn't fatal — but it means every cache below misses, so
    // the request silently costs model calls. Most likely cause: the
    // valuation_json migration hasn't been pushed to this environment yet.
    if (cacheReadError) {
      console.error("Failed to read ai_cache; proceeding uncached", cacheReadError);
    }

    storedValuations = cached?.valuation_json ?? null;

    // Same VIN, same mileage, same damage: no reason to ask the model again.
    const previous = readCachedValuation(storedValuations, cacheKey);
    if (previous) {
      return NextResponse.json(previous);
    }

    if (cached?.parts_json) {
      const parsedParts = AiPartsResponseSchema.safeParse(cached.parts_json);
      if (parsedParts.success) {
        cachedParts = parsedParts.data;
      } else {
        // Falling through to generation would silently spend a model call on a
        // VIN we thought was cached, so say so rather than swallowing it.
        console.error(
          `Cached parts for ${vin} failed the #13 contract; regenerating`,
          parsedParts.error.issues
        );
      }
    }

    if (cached?.decoded_json) {
      vehicle = DecodedVehicleSchema.parse(cached.decoded_json);
    } else {
      try {
        vehicle = await decodeVinFromNhtsa(vin);
      } catch (error) {
        if (error instanceof InvalidVinError) {
          return NextResponse.json({ error: error.message }, { status: 422 });
        }
        console.error("VIN decode failed", error);
        return NextResponse.json(
          { error: "Couldn't reach the VIN decoder, try again in a moment." },
          { status: 502 }
        );
      }

      const { error: upsertError } = await supabase
        .from("ai_cache")
        .upsert({ vin, decoded_json: vehicle });
      if (upsertError) console.error("Failed to cache decoded VIN", upsertError);
    }
  }

  const describedVehicle = vehicle
    ? [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
        .filter(Boolean)
        .join(" ")
    : [
        input.vehicle?.year,
        input.vehicle?.make,
        input.vehicle?.model,
        input.vehicle?.trim,
      ]
        .filter(Boolean)
        .join(" ");

  const promptInput: ValuationPromptInput = {
    vehicleDescription: describedVehicle,
    engine: vehicle?.engine ?? null,
    transmission: vehicle?.transmission ?? null,
    body: vehicle?.body ?? null,
    odometerKm: input.odometer_km,
    damage: input.damage,
    damageNotes: input.damage_notes ?? null,
    parts: cachedParts
      ? {
          count: cachedParts.parts.length,
          totalCad: Math.round(sumPartsValueCents(cachedParts.parts) / 100),
        }
      : null,
  };

  const client = getAiClient();

  // With a cached parts list the valuation is one call. Without one we need a parts
  // list too, and running them in sequence could blow maxDuration — so they go in
  // parallel, and the valuation simply doesn't get the parts total as context.
  const shouldGenerateParts = vin !== null && vehicle !== null && cachedParts === null;

  const [valuationResult, partsResult] = await Promise.allSettled([
    generateValuation(client, promptInput),
    shouldGenerateParts
      ? generateParts(client, vin!, vehicle!)
      : Promise.resolve(null),
  ]);

  if (valuationResult.status === "rejected") {
    const error = valuationResult.reason;
    console.error("Valuation generation failed", error);
    if (error instanceof AiProviderError && error.retryable) {
      return NextResponse.json(
        { error: "The AI service is busy right now, try again in a minute." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Couldn't value this vehicle, try again in a moment." },
      { status: 502 }
    );
  }

  let parts = cachedParts;
  let partsSource: PartsSource = cachedParts ? "cached" : "unavailable";

  if (partsResult.status === "fulfilled" && partsResult.value) {
    parts = partsResult.value;
    partsSource = "generated";

    const { error: upsertError } = await supabase
      .from("ai_cache")
      .upsert({ vin, parts_json: parts });
    if (upsertError) console.error("Failed to cache generated parts", upsertError);
  } else if (partsResult.status === "rejected") {
    // A failed parts list costs us the parting-out column, not the whole answer.
    console.error("Parts generation for valuation failed", partsResult.reason);
  }

  const options = computeOptions({
    ai: valuationResult.value,
    partsValueCents: parts ? sumPartsValueCents(parts.parts) : 0,
    listingCount: parts?.parts.length ?? 0,
    partsSource,
  });

  const response: ValuationResponse = {
    vin,
    vehicle,
    odometer_km: input.odometer_km,
    damage: input.damage,
    options,
    recommendation: pickRecommendation(options),
    assumptions: {
      labour_rate_cents_per_hour: VALUATION_ASSUMPTIONS.labourRateCentsPerHour,
      storage_cents_per_month: VALUATION_ASSUMPTIONS.storageCentsPerMonth,
    },
    comparables: valuationResult.value.comparables,
    confidence: valuationResult.value.confidence,
    generated_at: new Date().toISOString(),
  };

  let validated: ValuationResponse;
  try {
    validated = ValuationResponseSchema.parse(response);
  } catch (error) {
    // Our own contract broke, not the model's — worth a 500 rather than shipping
    // a shape the valuation page can't read.
    console.error(
      "Valuation response failed its own schema",
      error instanceof ZodError ? error.issues : error
    );
    return NextResponse.json(
      { error: "Couldn't value this vehicle, try again in a moment." },
      { status: 500 }
    );
  }

  // Don't cache an answer that's missing its parting-out column: the parts failure
  // behind it is usually transient, and storing it would keep serving the
  // incomplete valuation instead of retrying.
  if (vin && partsSource !== "unavailable") {
    const { error: cacheError } = await supabase.from("ai_cache").upsert({
      vin,
      valuation_json: writeCachedValuation(storedValuations, cacheKey, validated),
    });
    if (cacheError) console.error("Failed to cache the valuation", cacheError);
  }

  return NextResponse.json(validated);
}

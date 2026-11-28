import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { createClient } from "@/lib/supabase/server";
import { VinDecodeRequestSchema, DecodedVehicleSchema, type DecodedVehicle } from "@/lib/vin/schema";
import { decodeVinFromNhtsa, InvalidVinError } from "@/lib/vin/decode";
import { AiPartsResponseSchema, type AiPartsResponse } from "@/lib/parts/schema";
import { generateParts } from "@/lib/ai/generate-parts";
import { getAnthropicClient } from "@/lib/ai/client";

export async function POST(request: Request) {
  let vin: string;
  try {
    const body = await request.json();
    vin = VinDecodeRequestSchema.parse(body).vin.toUpperCase();
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Invalid VIN" },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  const supabase = await createClient();

  const { data: cached } = await supabase
    .from("ai_cache")
    .select("decoded_json, parts_json")
    .eq("vin", vin)
    .maybeSingle();

  if (cached?.parts_json) {
    return NextResponse.json(AiPartsResponseSchema.parse(cached.parts_json));
  }

  let vehicle: DecodedVehicle;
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

    const { error: decodeUpsertError } = await supabase
      .from("ai_cache")
      .upsert({ vin, decoded_json: vehicle });
    if (decodeUpsertError) {
      console.error("Failed to cache decoded VIN", decodeUpsertError);
    }
  }

  let parts: AiPartsResponse;
  try {
    parts = await generateParts(getAnthropicClient(), vin, vehicle);
  } catch (error) {
    console.error("AI parts generation failed", error);
    return NextResponse.json(
      { error: "Couldn't generate parts for this vehicle, try again in a moment." },
      { status: 502 }
    );
  }

  const { error: partsUpsertError } = await supabase
    .from("ai_cache")
    .upsert({ vin, parts_json: parts });
  if (partsUpsertError) {
    console.error("Failed to cache generated parts", partsUpsertError);
  }

  return NextResponse.json(parts);
}

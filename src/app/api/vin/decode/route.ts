import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { VinDecodeRequestSchema } from "@/lib/vin/schema";
import { decodeVinFromNhtsa, InvalidVinError } from "@/lib/vin/decode";
import type { DecodedVehicle } from "@/lib/vin/schema";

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

  // ai_cache is system data: only the server (secret key) may read or write it (#17).
  const supabase = createAdminClient();

  const { data: cached } = await supabase
    .from("ai_cache")
    .select("decoded_json")
    .eq("vin", vin)
    .maybeSingle();

  if (cached?.decoded_json) {
    return NextResponse.json(cached.decoded_json as DecodedVehicle);
  }

  let decoded: DecodedVehicle;
  try {
    decoded = await decodeVinFromNhtsa(vin);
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
    .upsert({ vin, decoded_json: decoded });

  if (upsertError) {
    console.error("Failed to cache decoded VIN", upsertError);
  }

  return NextResponse.json(decoded);
}

import {
  DecodedVehicleSchema,
  NhtsaDecodeVinValuesResponseSchema,
  type DecodedVehicle,
} from "./schema";

const NHTSA_DECODE_VIN_VALUES_URL =
  "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues";

// Thrown when NHTSA responded but the VIN doesn't resolve to a real vehicle
// (as opposed to NHTSA being unreachable, which is a different failure mode).
export class InvalidVinError extends Error {}

function blankToNull(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildEngine(displacementL: string | null, cylinders: string | null) {
  const parts: string[] = [];
  if (displacementL) {
    // NHTSA sometimes reports this as a long float (e.g. "2.998832712") rather
    // than the round number manufacturers advertise (e.g. "3.0").
    const rounded = Number.parseFloat(displacementL);
    parts.push(`${Number.isFinite(rounded) ? rounded.toFixed(1) : displacementL}L`);
  }
  if (cylinders) parts.push(`${cylinders}-cyl`);
  return parts.length > 0 ? parts.join(" ") : null;
}

export async function decodeVinFromNhtsa(vin: string): Promise<DecodedVehicle> {
  const response = await fetch(
    `${NHTSA_DECODE_VIN_VALUES_URL}/${encodeURIComponent(vin)}?format=json`
  );

  if (!response.ok) {
    throw new Error(`NHTSA vPIC request failed with status ${response.status}`);
  }

  const parsed = NhtsaDecodeVinValuesResponseSchema.parse(await response.json());
  const result = parsed.Results[0];

  const make = blankToNull(result?.Make);
  const model = blankToNull(result?.Model);

  if (!make || !model) {
    throw new InvalidVinError(
      blankToNull(result?.ErrorText) ?? "Could not decode this VIN — check it and try again."
    );
  }

  return DecodedVehicleSchema.parse({
    vin,
    year: result.ModelYear ? Number.parseInt(result.ModelYear, 10) : null,
    make,
    model,
    trim: blankToNull(result.Trim),
    engine: buildEngine(blankToNull(result.DisplacementL), blankToNull(result.EngineCylinders)),
    transmission: blankToNull(result.TransmissionStyle),
    body: blankToNull(result.BodyClass),
  });
}

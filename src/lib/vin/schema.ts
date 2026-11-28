import { z } from "zod";

export const VinDecodeRequestSchema = z.object({
  vin: z
    .string()
    .trim()
    .length(17, "VIN must be exactly 17 characters")
    .regex(/^[A-HJ-NPR-Z0-9]+$/i, "VIN contains invalid characters"),
});

// NHTSA's DecodeVinValues returns one flat object per VIN with ~140 fields.
// We only care about a handful — `.passthrough()` keeps the rest without listing them.
export const NhtsaDecodeResultSchema = z
  .object({
    ErrorCode: z.string().nullable().optional(),
    ErrorText: z.string().nullable().optional(),
    Make: z.string().nullable().optional(),
    Model: z.string().nullable().optional(),
    ModelYear: z.string().nullable().optional(),
    Trim: z.string().nullable().optional(),
    BodyClass: z.string().nullable().optional(),
    TransmissionStyle: z.string().nullable().optional(),
    DisplacementL: z.string().nullable().optional(),
    EngineCylinders: z.string().nullable().optional(),
  })
  .passthrough();

export const NhtsaDecodeVinValuesResponseSchema = z.object({
  Count: z.number(),
  Results: z.array(NhtsaDecodeResultSchema),
});

export const DecodedVehicleSchema = z.object({
  vin: z.string(),
  year: z.number().int().nullable(),
  make: z.string().nullable(),
  model: z.string().nullable(),
  trim: z.string().nullable(),
  engine: z.string().nullable(),
  transmission: z.string().nullable(),
  body: z.string().nullable(),
});

export type DecodedVehicle = z.infer<typeof DecodedVehicleSchema>;

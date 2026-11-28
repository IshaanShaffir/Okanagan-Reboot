import { z } from "zod";
import { PART_CATEGORIES } from "@/lib/parts/categories";

export const PublishPartSchema = z.object({
    title: z.string().trim().min(1).max(120),
    category: z.enum(PART_CATEGORIES),
    priceCents: z.number().int().min(0).max(2147483647),
    condition: z.enum(["new", "used_good", "used_fair", "for_parts"]),
    aiSuggested: z.boolean(),
    fitYearMin: z.number().int().nullable(),
    fitYearMax: z.number().int().nullable(),
}).refine(
    (part) =>
        (part.fitYearMin === null && part.fitYearMax === null) ||
        (part.fitYearMin !== null &&
            part.fitYearMax !== null &&
            part.fitYearMin >= 1950 &&
            part.fitYearMax <= new Date().getFullYear() + 2 &&
            part.fitYearMin <= part.fitYearMax),
    { message: "Invalid fitment year range" }
);

export const PublishListingsSchema = z.object({
    vehicleId: z.uuid(),
    parts: z.array(PublishPartSchema).min(1).max(100),
});

export type PublishPart = z.infer<typeof PublishPartSchema>;

export type PublishListingsRequest = z.infer<
    typeof PublishListingsSchema
>;
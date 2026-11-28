import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PART_CATEGORIES } from "./categories";
import { MOCK_PARTS_HONDA_CIVIC_2015 } from "./mock";
import hondaCivic2015Json from "./mock/honda-civic-2015.json";
import { AiPartsResponseSchema, SuggestedPartSchema } from "./schema";

const validPart = MOCK_PARTS_HONDA_CIVIC_2015.parts[0];

describe("AiPartsResponseSchema", () => {
  it("accepts the 2015 Honda Civic mock", () => {
    expect(AiPartsResponseSchema.safeParse(hondaCivic2015Json).success).toBe(true);
    expect(MOCK_PARTS_HONDA_CIVIC_2015.parts.length).toBeGreaterThanOrEqual(10);
  });

  it("rejects an empty parts list", () => {
    const result = AiPartsResponseSchema.safeParse({ ...hondaCivic2015Json, parts: [] });
    expect(result.success).toBe(false);
  });
});

describe("SuggestedPartSchema", () => {
  it("rejects a category that isn't in the #12 list", () => {
    const result = SuggestedPartSchema.safeParse({ ...validPart, category: "Flux Capacitor" });
    expect(result.success).toBe(false);
  });

  it("rejects price_min greater than price_max", () => {
    const result = SuggestedPartSchema.safeParse({ ...validPart, price_min: 200, price_max: 100 });
    expect(result.success).toBe(false);
  });

  it("rejects fractional prices (whole dollars only)", () => {
    const result = SuggestedPartSchema.safeParse({ ...validPart, price_min: 49.99 });
    expect(result.success).toBe(false);
  });

  it("rejects an inverted fit year range", () => {
    const result = SuggestedPartSchema.safeParse({
      ...validPart,
      fit_year_min: 2016,
      fit_year_max: 2012,
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown confidence label", () => {
    const result = SuggestedPartSchema.safeParse({ ...validPart, confidence: "very high" });
    expect(result.success).toBe(false);
  });

  it("requires notes to be present (null is fine)", () => {
    const withoutNotes: Record<string, unknown> = { ...validPart };
    delete withoutNotes.notes;
    expect(SuggestedPartSchema.safeParse(withoutNotes).success).toBe(false);
    expect(SuggestedPartSchema.safeParse({ ...validPart, notes: null }).success).toBe(true);
  });
});

describe("PART_CATEGORIES", () => {
  it("matches the categories seeded by the #12 migration", () => {
    const migrationsDir = join(process.cwd(), "supabase", "migrations");
    const file = readdirSync(migrationsDir).find((f) => f.endsWith("_seed_part_categories.sql"));
    expect(file, "seed_part_categories migration not found").toBeDefined();

    const sql = readFileSync(join(migrationsDir, file!), "utf8");
    // Rows look like: ('Engine', ARRAY[...], 150.00)
    const seeded = [...sql.matchAll(/^\s*\('([^']+)',\s*ARRAY\[/gm)].map((m) => m[1]);

    expect(seeded.length).toBe(50);
    expect([...PART_CATEGORIES].sort()).toEqual(seeded.sort());
  });
});

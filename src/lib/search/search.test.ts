import { describe, expect, it } from "vitest";
import {
  countCategories,
  vehicleLabel,
  MAX_YEAR,
  buildResults,
  parseSearchParams,
  resolveOriginCity,
  type CityRow,
  type ListingRow,
} from "./search";

describe("parseSearchParams", () => {
  it("returns no criteria and no errors before the form is submitted", () => {
    expect(parseSearchParams({})).toEqual({
      values: {
        year: "",
        make: "",
        model: "",
        part: "",
        city: "",
        radius: "",
        condition: "",
        minPrice: "",
        maxPrice: "",
      },
      criteria: null,
      errors: [],
      city: null,
    });
  });

  it("tells a missing city apart from an 'Anywhere' pick", () => {
    expect(parseSearchParams({}).city).toBeNull();
    expect(parseSearchParams({ city: "" }).city).toBe("");
    expect(parseSearchParams({ city: " Vernon " }).city).toBe("Vernon");
  });

  it("doesn't treat a city on its own as a submitted search", () => {
    const parsed = parseSearchParams({ city: "Vernon" });
    expect(parsed.errors).toEqual([]);
    expect(parsed.criteria).toBeNull();
  });

  it("parses a complete search, trimming whitespace", () => {
    const parsed = parseSearchParams({
      year: "2015",
      make: " Honda ",
      model: "Civic",
      part: "headlamp ",
    });

    expect(parsed.errors).toEqual([]);
    expect(parsed.criteria).toEqual({
      year: 2015,
      make: "Honda",
      model: "Civic",
      part: "headlamp",
      city: null,
      radius: null,
      condition: null,
      minPriceCents: null,
      maxPriceCents: null,
    });
  });

  it("takes the first value of repeated params", () => {
    const parsed = parseSearchParams({ year: ["2015", "1999"], make: "Honda", model: "Civic", part: "hood" });
    expect(parsed.criteria?.year).toBe(2015);
  });

  it("reports every missing or invalid field, keeping what was typed", () => {
    const parsed = parseSearchParams({ year: "15", make: "Honda", model: "", part: "" });
    expect(parsed.criteria).toBeNull();
    expect(parsed.values.make).toBe("Honda");
    expect(parsed.errors).toHaveLength(2);
    expect(parsed.errors[0]).toMatch(/year/);
    expect(parsed.errors[1]).toMatch(/model/);
  });

  it("browses every part for a make and model when year and part are left out", () => {
    const parsed = parseSearchParams({ make: "Honda", model: "Civic" });
    expect(parsed.errors).toEqual([]);
    expect(parsed.criteria).toMatchObject({ year: null, make: "Honda", model: "Civic", part: "" });
  });

  it("still needs a make and model to browse", () => {
    const parsed = parseSearchParams({ year: "2015", part: "hood" });
    expect(parsed.criteria).toBeNull();
    expect(parsed.errors).toHaveLength(2);
  });

  it("rejects years outside the supported range", () => {
    const base = { make: "Honda", model: "Civic", part: "hood" };
    expect(parseSearchParams({ ...base, year: "1949" }).criteria).toBeNull();
    expect(parseSearchParams({ ...base, year: String(MAX_YEAR + 1) }).criteria).toBeNull();
    expect(parseSearchParams({ ...base, year: "2015.5" }).criteria).toBeNull();
  });
  it("parses valid optional filters", () => {
    const parsed = parseSearchParams({
      year: "2015",
      make: "Honda",
      model: "Civic",
      part: "headlight",
      city: "kelowna",
      radius: "50",
      condition: "used_good",
      minPrice: "25.50",
      maxPrice: "200",
    });

    expect(parsed.errors).toEqual([]);
    expect(parsed.criteria).toMatchObject({
      city: "kelowna",
      radius: 50,
      condition: "used_good",
      minPriceCents: 2550,
      maxPriceCents: 20000,
    });
  });

  it("rejects an invalid radius", () => {
    const parsed = parseSearchParams({
      year: "2015",
      make: "Honda",
      model: "Civic",
      part: "headlight",
      radius: "75",
    });

    expect(parsed.criteria).toBeNull();
    expect(parsed.errors).toContain("Select a valid search radius.");
  });

  it("rejects an invalid condition", () => {
    const parsed = parseSearchParams({
      year: "2015",
      make: "Honda",
      model: "Civic",
      part: "headlight",
      condition: "unknown",
    });

    expect(parsed.criteria).toBeNull();
    expect(parsed.errors).toContain("Select a valid condition.");
  });

  it.each(["-10", "abc", "12.999", "21474836.48"])(
    "rejects an invalid price: %s",
    (price) => {
      const parsed = parseSearchParams({
        year: "2015",
        make: "Honda",
        model: "Civic",
        part: "headlight",
        minPrice: price,
      });

      expect(parsed.criteria).toBeNull();
      expect(parsed.errors).toContain("Enter a valid minimum price.");
    },
  );

  it("rejects a minimum price greater than the maximum", () => {
    const parsed = parseSearchParams({
      year: "2015",
      make: "Honda",
      model: "Civic",
      part: "headlight",
      minPrice: "200",
      maxPrice: "100",
    });

    expect(parsed.criteria).toBeNull();
    expect(parsed.errors).toContain(
      "Minimum price cannot exceed maximum price.",
    );
  });

  it("accepts zero as a valid price", () => {
    const parsed = parseSearchParams({
      year: "2015",
      make: "Honda",
      model: "Civic",
      part: "headlight",
      minPrice: "0",
    });

    expect(parsed.errors).toEqual([]);
    expect(parsed.criteria?.minPriceCents).toBe(0);
  });
});

describe("resolveOriginCity", () => {
  const cities: CityRow[] = [
    { id: "kelowna", name: "Kelowna", lat: 49.888, lng: -119.496 },
    { id: "vernon", name: "Vernon", lat: 50.267, lng: -119.272 },
  ];

  it("uses the picked city, ignoring case", () => {
    expect(resolveOriginCity(cities, "vernon", "kelowna")?.id).toBe("vernon");
  });

  it("falls back to the profile city when none is picked", () => {
    expect(resolveOriginCity(cities, null, "kelowna")?.id).toBe("kelowna");
  });

  it("falls back to the profile city for an unknown name", () => {
    expect(resolveOriginCity(cities, "Atlantis", "kelowna")?.id).toBe("kelowna");
  });

  it("has no origin for 'Anywhere', even with a profile city", () => {
    expect(resolveOriginCity(cities, "", "kelowna")).toBeNull();
  });

  it("has no origin for a signed-out buyer who didn't pick", () => {
    expect(resolveOriginCity(cities, null, null)).toBeNull();
  });
});

function row(overrides: Partial<ListingRow>): ListingRow {
  return {
    id: "listing",
    title: "2015 Honda Civic Headlight",
    price_cents: 12500,
    condition: "used_good",
    image_url: null,
    fit_make: "HONDA",
    fit_model: "Civic",
    fit_year_min: 2012,
    fit_year_max: 2015,
    lat: 49.888,
    lng: -119.496,
    ai_suggested: true,
    created_at: "2026-11-28T12:00:00Z",
    cities: { name: "Kelowna" },
    part_categories: { name: "Headlight" },
    profiles: { display_name: "Mike R.", is_business: false, business_name: null },
    ...overrides,
  };
}

const vehicle = { year: 2014, make: "Honda", model: "Civic" };
const kelowna = { lat: 49.888, lng: -119.496 };

describe("buildResults", () => {
  it("maps a row onto the listing card shape", () => {
    const [result] = buildResults([row({})], vehicle, kelowna);
    expect(result.fitment).toBe("likely_compatible");
    expect(result.listing).toMatchObject({
      id: "listing",
      price: 125,
      cityName: "Kelowna",
      distanceKm: 0,
      sellerName: "Mike R.",
      isBusiness: false,
      aiSuggested: true,
    });
  });

  it("shows a business's business name as the seller", () => {
    const [result] = buildResults(
      [row({ profiles: { display_name: "kaid", is_business: true, business_name: "Valley Pick-n-Pull" } })],
      vehicle,
      null,
    );
    expect(result.listing.sellerName).toBe("Valley Pick-n-Pull");
    expect(result.listing.isBusiness).toBe(true);
  });

  it("leaves distance empty when the buyer's location is unknown", () => {
    const [result] = buildResults([row({})], vehicle, null);
    expect(result.listing.distanceKm).toBeNull();
  });

  it("drops listings that don't fit the vehicle", () => {
    const results = buildResults(
      [row({ id: "fits" }), row({ id: "accord", fit_model: "Accord" }), row({ id: "old", fit_year_max: 2008, fit_year_min: 2001 })],
      vehicle,
      null,
    );
    expect(results.map((r) => r.listing.id)).toEqual(["fits"]);
  });

  it("orders nearest first, then fitment, then newest", () => {
    const vernon = { lat: 50.267, lng: -119.272 };
    const results = buildResults(
      [
        row({ id: "check-near", fit_year_min: null, fit_year_max: null }),
        row({ id: "likely-far", ...vernon }),
        row({ id: "likely-near-old", created_at: "2026-11-01T00:00:00Z" }),
        row({ id: "likely-near-new", created_at: "2026-11-28T00:00:00Z" }),
      ],
      vehicle,
      kelowna,
    );
    expect(results.map((r) => r.listing.id)).toEqual([
      "likely-near-new",
      "likely-near-old",
      "check-near",
      "likely-far",
    ]);
  });
  it("only includes listings within the selected radius", () => {
    const vernon = { lat: 50.267, lng: -119.272 };

    const results = buildResults(
      [
        row({ id: "kelowna" }),
        row({ id: "vernon", ...vernon }),
      ],
      vehicle,
      kelowna,
      25,
    );

    expect(results.map((r) => r.listing.id)).toEqual(["kelowna"]);
  });

  it("includes more listings when the radius increases", () => {
    const vernon = { lat: 50.267, lng: -119.272 };

    const results = buildResults(
      [
        row({ id: "kelowna" }),
        row({ id: "vernon", ...vernon }),
      ],
      vehicle,
      kelowna,
      50,
    );

    expect(results.map((r) => r.listing.id)).toEqual([
      "kelowna",
      "vernon",
    ]);
  });

  it("excludes listings with unknown distances when a radius is selected", () => {
    const results = buildResults(
      [
        row({ id: "known" }),
        row({ id: "unknown", lat: null, lng: null }),
      ],
      vehicle,
      kelowna,
      100,
    );

    expect(results.map((r) => r.listing.id)).toEqual(["known"]);
  });

  it("places unknown distances last when no radius is selected", () => {
    const results = buildResults(
      [
        row({ id: "unknown", lat: null, lng: null }),
        row({ id: "known" }),
      ],
      vehicle,
      kelowna,
    );

    expect(results.map((r) => r.listing.id)).toEqual([
      "known",
      "unknown",
    ]);
  });
});

describe("countCategories", () => {
  it("counts results per category, most first, skipping uncategorised ones", () => {
    const results = buildResults(
      [
        row({ id: "a", part_categories: { name: "Hood" } }),
        row({ id: "b", part_categories: { name: "Headlight" } }),
        row({ id: "c", part_categories: { name: "Headlight" } }),
        row({ id: "d", part_categories: null }),
      ],
      vehicle,
      kelowna,
    );
    expect(countCategories(results)).toEqual([
      { name: "Headlight", count: 2 },
      { name: "Hood", count: 1 },
    ]);
  });
});

describe("vehicleLabel", () => {
  it("leaves out a missing year", () => {
    expect(vehicleLabel({ year: 2015, make: "Honda", model: "Civic" })).toBe("2015 Honda Civic");
    expect(vehicleLabel({ year: null, make: "Honda", model: "Civic" })).toBe("Honda Civic");
  });
});

describe("buildResults without a year", () => {
  it("shows every make/model match as 'check fitment'", () => {
    const results = buildResults(
      [row({ id: "a" }), row({ id: "b", fit_year_min: 1990, fit_year_max: 1995 }), row({ id: "c", fit_model: "Accord" })],
      { year: null, make: "honda", model: "civic" },
      null,
    );
    expect(results.map((r) => [r.listing.id, r.fitment])).toEqual([
      ["a", "check_fitment"],
      ["b", "check_fitment"],
    ]);
  });
});

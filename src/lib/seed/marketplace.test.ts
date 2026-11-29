import { describe, expect, it } from "vitest";
import { PART_CATEGORIES } from "../parts/categories";
import { applicableCategories, generateMarketplace, type CityCoordinates } from "./marketplace";

const cities: CityCoordinates = {
  Kelowna: { lat: 49.888, lng: -119.496 },
  "West Kelowna": { lat: 49.8622, lng: -119.5958 },
  "Lake Country": { lat: 50.0633, lng: -119.4178 },
  Vernon: { lat: 50.267, lng: -119.272 },
  Penticton: { lat: 49.4991, lng: -119.5937 },
  Peachland: { lat: 49.7736, lng: -119.7357 },
};

const marketplace = generateMarketplace(cities);
const listings = marketplace.vehicles.flatMap((v) => v.listings);

describe("generateMarketplace", () => {
  it("is deterministic, so re-running the seed inserts the same data", () => {
    expect(generateMarketplace(cities)).toEqual(marketplace);
  });

  it("matches the #37 size targets", () => {
    expect(marketplace.sellers).toHaveLength(6);
    expect(marketplace.sellers.filter((s) => s.isBusiness).length).toBeGreaterThanOrEqual(2);
    expect(marketplace.sellers.filter((s) => !s.isBusiness).length).toBeGreaterThanOrEqual(2);
    expect(marketplace.vehicles.length).toBeGreaterThanOrEqual(15);
    expect(marketplace.vehicles.length).toBeLessThanOrEqual(20);
    expect(listings.length).toBeGreaterThanOrEqual(200);
    expect(listings.length).toBeLessThanOrEqual(400);
  });

  it("only uses real part categories", () => {
    const known = new Set<string>(PART_CATEGORIES);
    for (const listing of listings) expect(known.has(listing.category)).toBe(true);
  });

  it("gives every seller a unique seed email and a vehicle", () => {
    const emails = marketplace.sellers.map((s) => s.email);
    expect(new Set(emails).size).toBe(emails.length);
    for (const seller of marketplace.sellers) {
      expect(seller.email).toMatch(/^seed\+.+@example\.com$/);
      expect(marketplace.vehicles.some((v) => v.sellerSlug === seller.slug)).toBe(true);
    }
  });

  it("never lists the same category twice for one vehicle", () => {
    for (const vehicle of marketplace.vehicles) {
      const categories = vehicle.listings.map((l) => l.category);
      expect(new Set(categories).size).toBe(categories.length);
    }
  });

  it("produces fit ranges that include the donor vehicle's year", () => {
    for (const vehicle of marketplace.vehicles) {
      for (const listing of vehicle.listings) {
        expect(listing.fitMake).toBe(vehicle.make);
        expect(listing.fitModel).toBe(vehicle.model);
        if (listing.fitYearMin === null || listing.fitYearMax === null) {
          expect(listing.fitYearMin).toBeNull();
          expect(listing.fitYearMax).toBeNull();
          continue;
        }
        expect(listing.fitYearMin).toBeLessThanOrEqual(vehicle.year);
        expect(listing.fitYearMax).toBeGreaterThanOrEqual(vehicle.year);
      }
    }
  });

  it("includes a few listings with unknown fit years", () => {
    expect(listings.some((l) => l.fitYearMin === null)).toBe(true);
  });

  it("prices in whole dollars, rounded to $5", () => {
    for (const listing of listings) {
      expect(listing.priceCents).toBeGreaterThan(0);
      expect(listing.priceCents % 500).toBe(0);
    }
  });

  it("keeps listings within ~1 km of their seller's city", () => {
    for (const listing of listings) {
      const city = cities[listing.cityName];
      expect(Math.abs(listing.lat - city.lat)).toBeLessThanOrEqual(0.005);
      expect(Math.abs(listing.lng - city.lng)).toBeLessThanOrEqual(0.005);
    }
  });

  it("puts business listings exactly at the yard's city", () => {
    const yards = new Set(marketplace.sellers.filter((s) => s.isBusiness).map((s) => s.slug));
    for (const vehicle of marketplace.vehicles.filter((v) => yards.has(v.sellerSlug))) {
      const city = cities[vehicle.cityName];
      for (const listing of vehicle.listings) {
        expect(listing.lat).toBe(city.lat);
        expect(listing.lng).toBe(city.lng);
      }
    }
  });

  it("mixes published and sold listings, mostly published", () => {
    const sold = listings.filter((l) => l.status === "sold").length;
    expect(sold).toBeGreaterThan(0);
    expect(sold / listings.length).toBeLessThan(0.2);
  });

  it("throws a clear error when a city is missing", () => {
    expect(() => generateMarketplace({})).toThrow(/City "Kelowna" not found/);
  });
});

describe("applicableCategories", () => {
  it("leaves combustion parts off an EV", () => {
    const ev = applicableCategories({ kind: "sedan", ev: true });
    expect(ev).not.toContain("Engine");
    expect(ev).not.toContain("Alternator");
    expect(ev).toContain("Headlight");
  });

  it("matches body style and drivetrain", () => {
    const sedan = applicableCategories({ kind: "sedan" });
    expect(sedan).toContain("Trunk Lid");
    expect(sedan).not.toContain("Tailgate");
    expect(sedan).not.toContain("Clutch");
    expect(sedan).not.toContain("Turbocharger");

    const truck = applicableCategories({ kind: "truck", turbo: true, manual: true });
    expect(truck).toContain("Tailgate");
    expect(truck).toContain("Differential");
    expect(truck).toContain("Turbocharger");
    expect(truck).toContain("Clutch");
    expect(truck).not.toContain("Trunk Lid");
  });
});

import { describe, expect, it } from "vitest";
import { PART_CATEGORIES } from "../parts/categories";
import { generateMarketplace, type CityCoordinates } from "./marketplace";
import { SEED_PHOTOS } from "./photos";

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

  it("is a small, curated marketplace", () => {
    expect(marketplace.sellers).toHaveLength(6);
    expect(marketplace.sellers.filter((s) => s.isBusiness).length).toBeGreaterThanOrEqual(2);
    expect(marketplace.sellers.filter((s) => !s.isBusiness).length).toBeGreaterThanOrEqual(2);
    expect(marketplace.vehicles.length).toBeGreaterThanOrEqual(10);
    expect(listings.length).toBeGreaterThanOrEqual(40);
    expect(listings.length).toBeLessThanOrEqual(70);
  });

  it("gives every vehicle a photo, and only uses photos from the manifest", () => {
    for (const vehicle of marketplace.vehicles) expect(SEED_PHOTOS[vehicle.photo]).toBeDefined();
    for (const listing of listings) if (listing.photo) expect(SEED_PHOTOS[listing.photo]).toBeDefined();
  });

  it("writes a real description for every listing", () => {
    for (const listing of listings) expect(listing.description.length).toBeGreaterThan(40);
  });

  it("has several listings for each example search on /search", () => {
    const examples = [
      { model: "Civic", year: 2015, category: "Headlight" },
      { model: "F-150", year: 2011, category: "Tailgate" },
      { model: "Model 3", year: 2018, category: "Side Mirror" },
    ];
    for (const { model, year, category } of examples) {
      const hits = listings.filter(
        (l) =>
          l.fitModel === model &&
          l.category === category &&
          l.status === "published" &&
          (l.fitYearMin === null || (l.fitYearMin - 2 <= year && year <= l.fitYearMax! + 2)),
      );
      expect(hits.length, `${year} ${model} ${category}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("has more than one donor for popular models", () => {
    for (const model of ["Civic", "F-150", "Model 3"]) {
      expect(marketplace.vehicles.filter((v) => v.model === model).length).toBeGreaterThanOrEqual(2);
    }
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

  it("never lists the same part twice for one vehicle", () => {
    for (const vehicle of marketplace.vehicles) {
      const titles = vehicle.listings.map((l) => l.title);
      expect(new Set(titles).size).toBe(titles.length);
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

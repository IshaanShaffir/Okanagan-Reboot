import { describe, expect, it } from "vitest";
import {
  centsToPriceInput,
  formatCents,
  groupListingsByVehicle,
  MAX_PRICE_CENTS,
  parsePriceToCents,
  summariseListings,
  type DashboardListing,
  type DashboardVehicle,
  type ListingStatus,
} from "./dashboard";

function vehicle(id: string): DashboardVehicle {
  return {
    id,
    vin: `VIN${id}`,
    year: 2015,
    make: "HONDA",
    model: "Civic",
    trim: "LX",
    odometerKm: 142000,
    cityName: "Kelowna",
    photoUrl: null,
  };
}

function listing(
  id: string,
  vehicleId: string,
  status: ListingStatus,
  priceCents = 10000
): DashboardListing {
  return {
    id,
    vehicleId,
    title: `Part ${id}`,
    description: null,
    priceCents,
    condition: "used_good",
    status,
    aiSuggested: true,
    weightKg: null,
  };
}

describe("summariseListings", () => {
  it("counts each status and totals only published value", () => {
    expect(
      summariseListings([
        listing("1", "v1", "published", 12000),
        listing("2", "v1", "published", 8000),
        listing("3", "v1", "sold", 50000),
        listing("4", "v1", "draft", 99900),
      ])
    ).toEqual({
      total: 4,
      published: 2,
      sold: 1,
      draft: 1,
      publishedValueCents: 20000,
    });
  });

  it("handles a vehicle with nothing listed", () => {
    expect(summariseListings([])).toEqual({
      total: 0,
      published: 0,
      sold: 0,
      draft: 0,
      publishedValueCents: 0,
    });
  });
});

describe("groupListingsByVehicle", () => {
  it("attaches listings to their vehicle and keeps vehicle order", () => {
    const result = groupListingsByVehicle(
      [vehicle("v1"), vehicle("v2")],
      [
        listing("1", "v2", "published"),
        listing("2", "v1", "published"),
        listing("3", "v2", "sold"),
      ]
    );

    expect(result.map((group) => group.vehicle.id)).toEqual(["v1", "v2"]);
    expect(result[0].listings.map((l) => l.id)).toEqual(["2"]);
    expect(result[1].listings.map((l) => l.id)).toEqual(["1", "3"]);
  });

  it("keeps a vehicle with no listings — that's the prompt to go list parts", () => {
    const result = groupListingsByVehicle([vehicle("v1")], []);
    expect(result).toHaveLength(1);
    expect(result[0].listings).toEqual([]);
    expect(result[0].summary.total).toBe(0);
  });

  it("drops a listing whose vehicle isn't in the list", () => {
    const result = groupListingsByVehicle(
      [vehicle("v1")],
      [listing("1", "v1", "published"), listing("2", "gone", "published")]
    );
    expect(result).toHaveLength(1);
    expect(result[0].listings.map((l) => l.id)).toEqual(["1"]);
  });

  it("summarises per vehicle, not across all of them", () => {
    const result = groupListingsByVehicle(
      [vehicle("v1"), vehicle("v2")],
      [
        listing("1", "v1", "published", 10000),
        listing("2", "v2", "published", 25000),
      ]
    );
    expect(result[0].summary.publishedValueCents).toBe(10000);
    expect(result[1].summary.publishedValueCents).toBe(25000);
  });
});

describe("parsePriceToCents", () => {
  it("parses whole dollars and cents", () => {
    expect(parsePriceToCents("120")).toEqual({ ok: true, value: 12000 });
    expect(parsePriceToCents("120.50")).toEqual({ ok: true, value: 12050 });
    expect(parsePriceToCents("0")).toEqual({ ok: true, value: 0 });
  });

  it("accepts a single decimal place and a leading dollar sign", () => {
    expect(parsePriceToCents("120.5")).toEqual({ ok: true, value: 12050 });
    expect(parsePriceToCents("$89.99")).toEqual({ ok: true, value: 8999 });
  });

  it("avoids float drift that would silently change the seller's price", () => {
    // 120.54 * 100 is 12053.999999999998 in IEEE 754.
    expect(parsePriceToCents("120.54")).toEqual({ ok: true, value: 12054 });
    expect(parsePriceToCents("8.07")).toEqual({ ok: true, value: 807 });
  });

  it("requires a value", () => {
    expect(parsePriceToCents("  ")).toEqual({ ok: false, error: "Enter a price" });
  });

  it("rejects anything that isn't a plain dollar amount", () => {
    expect(parsePriceToCents("120.555").ok).toBe(false);
    expect(parsePriceToCents("-5").ok).toBe(false);
    expect(parsePriceToCents("1,200").ok).toBe(false);
    expect(parsePriceToCents("free").ok).toBe(false);
  });

  it("rejects a price the int4 column can't hold", () => {
    expect(parsePriceToCents("21474836.47")).toEqual({
      ok: true,
      value: MAX_PRICE_CENTS,
    });
    expect(parsePriceToCents("21474836.48")).toEqual({
      ok: false,
      error: "That price is too high",
    });
  });
});

describe("centsToPriceInput", () => {
  it("round-trips through parsePriceToCents", () => {
    for (const cents of [0, 807, 12000, 12054, MAX_PRICE_CENTS]) {
      expect(parsePriceToCents(centsToPriceInput(cents))).toEqual({
        ok: true,
        value: cents,
      });
    }
  });
});

describe("formatCents", () => {
  it("drops the decimals on round dollar amounts", () => {
    expect(formatCents(12000)).toBe("$120");
  });

  it("keeps them otherwise", () => {
    expect(formatCents(12050)).toBe("$120.50");
  });
});

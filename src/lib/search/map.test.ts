import { describe, expect, it } from "vitest";
import { formatPinPrice, mapBounds, mapPins } from "./map";
import type { SearchResult } from "./search";

const KELOWNA = { lat: 49.888, lng: -119.496 };

function result(id: string, price: number, point: SearchResult["point"], distanceKm: number | null = null): SearchResult {
  return {
    listing: { id, title: `Part ${id}`, price, condition: "used_good", cityName: "Kelowna", distanceKm },
    fitment: id === "a" ? "likely_compatible" : "check_fitment",
    point,
    categoryName: null,
  };
}

describe("formatPinPrice", () => {
  it.each([
    [85, "$85"],
    [215, "$215"],
    [999.5, "$1,000"],
    [1000, "$1k"],
    [1250, "$1.3k"],
    [12_400, "$12k"],
  ])("%d → %s", (dollars, label) => {
    expect(formatPinPrice(dollars)).toBe(label);
  });
});

describe("mapPins", () => {
  it("pins only the results that have a location, keeping order and details", () => {
    const pins = mapPins([
      result("a", 215, KELOWNA, 3.2),
      result("b", 90, null),
      result("c", 1250.5, { lat: 50.267, lng: -119.272 }),
    ]);

    expect(pins.map((pin) => pin.id)).toEqual(["a", "c"]);
    expect(pins[0]).toMatchObject({
      title: "Part a",
      priceLabel: "$215",
      price: "$215",
      distanceKm: 3.2,
      cityName: "Kelowna",
      likelyCompatible: true,
    });
    expect(pins[1]).toMatchObject({ priceLabel: "$1.3k", price: "$1,250.50", likelyCompatible: false });
  });
});

describe("mapBounds", () => {
  it("returns null when there's nothing to show", () => {
    expect(mapBounds([], null, null)).toBeNull();
  });

  it("fits every pin", () => {
    expect(mapBounds([KELOWNA, { lat: 50.267, lng: -119.272 }], null, null)).toEqual([
      [49.888, -119.496],
      [50.267, -119.272],
    ]);
  });

  it("includes the whole radius circle around the buyer's city", () => {
    const [[south, west], [north, east]] = mapBounds([KELOWNA], KELOWNA, 50)!;
    // 50 km is ~0.45° of latitude, and more degrees of longitude this far north.
    expect(north - KELOWNA.lat).toBeCloseTo(0.449, 2);
    expect(KELOWNA.lat - south).toBeCloseTo(0.449, 2);
    expect(east - KELOWNA.lng).toBeGreaterThan(0.6);
    expect(KELOWNA.lng - west).toBeGreaterThan(0.6);
  });

  it("still centres on the buyer's city when nothing matched", () => {
    expect(mapBounds([], KELOWNA, null)).toEqual([
      [49.888, -119.496],
      [49.888, -119.496],
    ]);
  });
});

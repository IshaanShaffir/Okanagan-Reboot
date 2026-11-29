import { describe, expect, it } from "vitest";
import {
  byDistance,
  displayMake,
  fitVehicleLabel,
  formatDollars,
  formatKm,
  spreadOverlapping,
} from "./landing";
import { distanceKm } from "../geo/distance";

describe("displayMake", () => {
  it("title-cases shouted makes", () => {
    expect(displayMake("HYUNDAI")).toBe("Hyundai");
    expect(displayMake("MERCEDES-BENZ")).toBe("Mercedes-Benz");
    expect(displayMake("LAND ROVER")).toBe("Land Rover");
    expect(displayMake("KIA")).toBe("Kia");
  });

  it("keeps acronyms and already-cased makes", () => {
    expect(displayMake("BMW")).toBe("BMW");
    expect(displayMake("GMC")).toBe("GMC");
    expect(displayMake("Honda")).toBe("Honda");
  });
});

describe("fitVehicleLabel", () => {
  const fit = (min: number | null, max: number | null, make: string | null = "TOYOTA", model: string | null = "Corolla") => ({
    fit_make: make,
    fit_model: model,
    fit_year_min: min,
    fit_year_max: max,
  });

  it("shows a single year or a range", () => {
    expect(fitVehicleLabel(fit(2017, 2017))).toBe("2017 Toyota Corolla");
    expect(fitVehicleLabel(fit(2010, 2014))).toBe("2010–2014 Toyota Corolla");
  });

  it("copes with missing pieces", () => {
    expect(fitVehicleLabel(fit(null, null))).toBe("Toyota Corolla");
    expect(fitVehicleLabel(fit(null, null, null, null))).toBeNull();
  });
});

describe("byDistance", () => {
  it("drops unlocated listings and sorts nearest first", () => {
    const origin = { lat: 49.888, lng: -119.496 };
    const result = byDistance(
      [
        { id: "far", lat: 50.267, lng: -119.272 },
        { id: "none", lat: null, lng: null },
        { id: "near", lat: 49.89, lng: -119.5 },
      ],
      origin
    );
    expect(result.map((r) => r.id)).toEqual(["near", "far"]);
    expect(result[0].distanceKm).toBeLessThan(1);
  });
});

describe("spreadOverlapping", () => {
  it("leaves lone points alone and fans out stacked ones", () => {
    const stacked = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, lat: 49.888, lng: -119.496 }));
    const result = spreadOverlapping([{ id: "solo", lat: 50.2, lng: -119.3 }, ...stacked]);

    const solo = result.find((r) => r.id === "solo")!;
    expect([solo.displayLat, solo.displayLng]).toEqual([50.2, -119.3]);

    const positions = new Set(result.map((r) => `${r.displayLat.toFixed(4)},${r.displayLng.toFixed(4)}`));
    expect(positions.size).toBe(9);
    for (const r of result.filter((r) => r.id !== "solo")) {
      expect(distanceKm({ lat: r.lat, lng: r.lng }, { lat: r.displayLat, lng: r.displayLng })).toBeLessThan(6.5);
    }
  });
});

describe("formatting", () => {
  it("formats dollars and kilometres", () => {
    expect(formatDollars(120000)).toBe("$1,200");
    expect(formatKm(0)).toBe("< 1 km");
    expect(formatKm(2.14)).toBe("2.1 km");
    expect(formatKm(45.6)).toBe("46 km");
  });
});

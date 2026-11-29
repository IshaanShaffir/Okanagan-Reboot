import { describe, expect, it } from "vitest";
import { distanceKm } from "./distance";

const kelowna = { lat: 49.888, lng: -119.496 };
const vernon = { lat: 50.267, lng: -119.272 };
const penticton = { lat: 49.4991, lng: -119.5937 };

describe("distanceKm", () => {
  it("is zero for the same point", () => {
    expect(distanceKm(kelowna, kelowna)).toBe(0);
  });

  it("gives realistic straight-line distances between Okanagan cities", () => {
    expect(distanceKm(kelowna, vernon)).toBeCloseTo(45.4, 0);
    expect(distanceKm(kelowna, penticton)).toBeCloseTo(43.9, 0);
  });

  it("is symmetric", () => {
    expect(distanceKm(vernon, penticton)).toBeCloseTo(distanceKm(penticton, vernon), 10);
  });
});

import { describe, expect, it } from "vitest";
import {
  describeVehicle,
  formatDistanceKm,
  distanceFromBuyer,
  formatPriceCents,
  formatYearRange,
  isListingId,
  listingPoint,
  messageAction,
} from "./detail";
import { distanceKm } from "../geo/distance";

const KELOWNA = { lat: 49.888, lng: -119.496 };
const VERNON = { lat: 50.2671, lng: -119.272 };

describe("isListingId", () => {
  it("accepts a UUID and rejects anything else", () => {
    expect(isListingId("13000000-0000-0000-0000-000000000001")).toBe(true);
    expect(isListingId("not-a-uuid")).toBe(false);
    expect(isListingId("1; drop table listings")).toBe(false);
  });
});

describe("formatYearRange", () => {
  it.each([
    [2012, 2015, "2012–2015"],
    [2015, 2015, "2015"],
    [2012, null, "2012+"],
    [null, 2015, "Up to 2015"],
    [null, null, null],
  ])("%s–%s → %s", (min, max, expected) => {
    expect(formatYearRange(min, max)).toBe(expected);
  });
});

describe("formatPriceCents", () => {
  it("drops cents on whole-dollar prices and keeps them otherwise", () => {
    expect(formatPriceCents(12000)).toBe("$120");
    expect(formatPriceCents(12050)).toBe("$120.50");
  });
});

describe("describeVehicle", () => {
  it("joins what's known and returns null when nothing is", () => {
    expect(describeVehicle({ year: 2015, make: "HONDA", model: "Civic", trim: null })).toBe("2015 HONDA Civic");
    expect(describeVehicle({ year: null, make: null, model: null, trim: null })).toBeNull();
  });
});

describe("distance", () => {
  it("measures Kelowna to Vernon at roughly 44 km straight-line", () => {
    expect(distanceKm(KELOWNA, VERNON)).toBeGreaterThan(40);
    expect(distanceKm(KELOWNA, VERNON)).toBeLessThan(48);
    expect(distanceKm(KELOWNA, KELOWNA)).toBe(0);
  });

  it("formats short and long distances", () => {
    expect(formatDistanceKm(0.4)).toBe("Under 1 km");
    expect(formatDistanceKm(4.25)).toBe("4.3 km");
    expect(formatDistanceKm(43.6)).toBe("44 km");
  });

  it("prefers the listing's own pin, falling back to its city", () => {
    expect(listingPoint({ lat: 1, lng: 2 }, KELOWNA)).toEqual({ lat: 1, lng: 2 });
    expect(listingPoint({ lat: null, lng: null }, KELOWNA)).toEqual(KELOWNA);
    expect(listingPoint({ lat: null, lng: null }, null)).toBeNull();
  });

  it("returns null when the buyer's location is unknown", () => {
    expect(distanceFromBuyer(KELOWNA, null)).toBeNull();
    expect(distanceFromBuyer(null, VERNON)).toBeNull();
  });
});

describe("messageAction", () => {
  const listing = { id: "13000000-0000-0000-0000-000000000001", seller_id: "seller", status: "published" };

  it("sends signed-out visitors to log in and back", () => {
    expect(messageAction(listing, null)).toEqual({
      kind: "sign_in",
      href: "/login?next=%2Flistings%2F13000000-0000-0000-0000-000000000001",
    });
  });

  it("won't let a seller message themselves", () => {
    expect(messageAction(listing, "seller")).toEqual({ kind: "own_listing" });
  });

  it("disables messaging on sold parts", () => {
    expect(messageAction({ ...listing, status: "sold" }, "buyer")).toEqual({ kind: "sold" });
  });

  it("lets a signed-in buyer message the seller", () => {
    expect(messageAction(listing, "buyer")).toEqual({
      kind: "message",
      href: "/inbox?listing=13000000-0000-0000-0000-000000000001",
    });
  });
});

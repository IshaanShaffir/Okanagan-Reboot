import { describe, expect, it } from "vitest";
import {
    getListingCoordinates,
    getCategoryNames,
    prepareListingRows,
} from "./publish";
import type { PublishPart } from "./schema";

const part: PublishPart = {
    title: "Front Brake Caliper",
    category: "Brake Caliper",
    priceCents: 12550,
    condition: "used_good",
    aiSuggested: true,
    fitYearMin: 2012,
    fitYearMax: 2015,
};

const vehicle = {
    id: "vehicle-1",
    make: "HONDA",
    model: "Civic",
    city_id: "city-1",
};

const sellerId = "seller-1";

const categoryIds = new Map([
    ["Brake Caliper", "category-1"],
]);

const coordinates = {
    lat: 49.888,
    lng: -119.496,
};

describe("getListingCoordinates", () => {
    it("preserves coordinates for business sellers", () => {
        expect(
            getListingCoordinates(49.888, -119.496, true)
        ).toEqual(coordinates);
    });

    it("keeps private seller coordinates within the allowed offset", () => {
        const result = getListingCoordinates(
            49.888,
            -119.496,
            false
        );

        expect(
            Math.abs(result.lat - coordinates.lat)
        ).toBeLessThanOrEqual(0.005);

        expect(
            Math.abs(result.lng - coordinates.lng)
        ).toBeLessThanOrEqual(0.005);
    });
});

describe("getCategoryNames", () => {
    it("returns unique category names", () => {
        const parts: PublishPart[] = [
            part,
            { ...part, title: "Rear Brake Caliper" },
            { ...part, category: "Radiator" },
        ];

        expect(getCategoryNames(parts)).toEqual([
            "Brake Caliper",
            "Radiator",
        ]);
    });
});

describe("prepareListingRows", () => {
    it("creates one listing row per selected part", () => {
        const rows = prepareListingRows(
            [part, { ...part, title: "Rear Brake Caliper" }],
            vehicle,
            sellerId,
            categoryIds,
            coordinates
        );

        expect(rows).toHaveLength(2);
        expect(rows[0].title).toBe("Front Brake Caliper");
        expect(rows[1].title).toBe("Rear Brake Caliper");
    });

    it("correctly maps listing fields", () => {
        const rows = prepareListingRows(
            [part],
            vehicle,
            sellerId,
            categoryIds,
            coordinates
        );

        expect(rows[0]).toEqual({
            vehicle_id: "vehicle-1",
            seller_id: "seller-1",
            category_id: "category-1",
            title: "Front Brake Caliper",
            condition: "used_good",
            price_cents: 12550,
            fit_make: "HONDA",
            fit_model: "Civic",
            fit_year_min: 2012,
            fit_year_max: 2015,
            city_id: "city-1",
            lat: 49.888,
            lng: -119.496,
            status: "published",
            ai_suggested: true,
        });
    });

    it("preserves the non-AI status of manually added parts", () => {
        const rows = prepareListingRows(
            [{
                ...part,
                aiSuggested: false,
                fitYearMin: null,
                fitYearMax: null,
            }],
            vehicle,
            sellerId,
            categoryIds,
            coordinates
        );

        expect(rows[0].ai_suggested).toBe(false);
        expect(rows[0].fit_year_min).toBeNull();
        expect(rows[0].fit_year_max).toBeNull();
    });

    it("rejects a part without a matching database category", () => {
        expect(() =>
            prepareListingRows(
                [part],
                vehicle,
                sellerId,
                new Map(),
                coordinates
            )
        ).toThrow("Category not found: Brake Caliper");
    });
});
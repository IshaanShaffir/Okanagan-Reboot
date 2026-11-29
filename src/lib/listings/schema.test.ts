import { describe, expect, it } from "vitest";
import { PublishListingsSchema } from "./schema";

const validPart = {
    title: "Front Brake Caliper",
    category: "Brake Caliper",
    priceCents: 12550,
    condition: "used_good",
    aiSuggested: true,
    fitYearMin: 2012,
    fitYearMax: 2015,
};

const validRequest = {
    vehicleId: "550e8400-e29b-41d4-a716-446655440000",
    parts: [validPart],
};

describe("PublishListingsSchema", () => {
    it("accepts a valid publishing request", () => {
        expect(
            PublishListingsSchema.safeParse(validRequest).success
        ).toBe(true);
    });

    it("rejects an invalid vehicle ID", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                vehicleId: "invalid-id",
            }).success
        ).toBe(false);
    });

    it("rejects an empty parts selection", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [],
            }).success
        ).toBe(false);
    });

    it("rejects a negative price", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{ ...validPart, priceCents: -100 }],
            }).success
        ).toBe(false);
    });

    it("rejects fractional cents", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{ ...validPart, priceCents: 125.5 }],
            }).success
        ).toBe(false);
    });

    it("rejects prices exceeding the database integer limit", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{ ...validPart, priceCents: 2147483648 }],
            }).success
        ).toBe(false);
    });

    it("rejects a missing condition", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{ ...validPart, condition: null }],
            }).success
        ).toBe(false);
    });

    it("rejects an empty listing title", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{ ...validPart, title: "   " }],
            }).success
        ).toBe(false);
    });

    it("rejects an unknown category", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{ ...validPart, category: "Unknown" }],
            }).success
        ).toBe(false);
    });

    it("rejects a reversed fitment year range", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{
                    ...validPart,
                    fitYearMin: 2015,
                    fitYearMax: 2012,
                }],
            }).success
        ).toBe(false);
    });

    it("accepts a manually added part without AI fitment years", () => {
        expect(
            PublishListingsSchema.safeParse({
                ...validRequest,
                parts: [{
                    ...validPart,
                    aiSuggested: false,
                    fitYearMin: null,
                    fitYearMax: null,
                }],
            }).success
        ).toBe(true);
    });
});
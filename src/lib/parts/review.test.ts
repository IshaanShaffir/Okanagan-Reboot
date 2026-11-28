import { describe, expect, it } from "vitest";
import { createReviewedParts, getReviewSummary } from "./review";
import type { ReviewedPart } from "./review";
import { MOCK_PARTS_HONDA_CIVIC_2015 } from "./mock";

describe("createReviewedParts", () => {
    it("creates a review entry for every suggested part", () => {
        const suggestions = MOCK_PARTS_HONDA_CIVIC_2015.parts;
        const parts = createReviewedParts(suggestions);

        expect(parts).toHaveLength(suggestions.length);
    });

    it("calculates the midpoint of the AI price range", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        expect(parts[0].price).toBe(1250);
    });

    it("initializes all parts as unselected", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        expect(parts.every((part) => !part.included)).toBe(true);
    });

    it("marks suggested parts as AI-generated", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        expect(parts.every((part) => part.aiSuggested)).toBe(true);
    });
});

describe("getReviewSummary", () => {
    it("returns zero when no parts are selected", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        expect(getReviewSummary(parts)).toEqual({
            selectedCount: 0,
            totalValue: 0,
        });
    });

    it("only includes selected parts in the total", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        parts[0].included = true;

        expect(getReviewSummary(parts)).toEqual({
            selectedCount: 1,
            totalValue: 1250,
        });
    });

    it("reflects edited prices in the total", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        parts[0].included = true;
        parts[0].price = 1000;

        expect(getReviewSummary(parts)).toEqual({
            selectedCount: 1,
            totalValue: 1000,
        });
    });

    it("includes manually added parts in the total", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        const manualPart: ReviewedPart = {
            id: "manual-1",
            title: "Spare Tire",
            category: "Tire",
            price: 75,
            condition: "used_good",
            included: true,
            aiSuggested: false,
            suggestion: null,
        };

        parts[0].included = true;
        parts.push(manualPart);

        expect(getReviewSummary(parts)).toEqual({
            selectedCount: 2,
            totalValue: 1325,
        });
    });
});
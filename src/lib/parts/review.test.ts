import { describe, expect, it } from "vitest";
import {
    DEFAULT_CONDITION,
    PART_GROUPS,
    createReviewedParts,
    getReviewSummary,
    groupParts,
    isValidPrice,
    partProblem,
} from "./review";
import type { ReviewedPart } from "./review";
import { PART_CATEGORIES } from "./categories";
import { MOCK_PARTS_HONDA_CIVIC_2015 } from "./mock";

/** Reviewed parts with nothing selected, for the summary tests. */
function unselected(): ReviewedPart[] {
    return createReviewedParts(MOCK_PARTS_HONDA_CIVIC_2015.parts).map((part) => ({
        ...part,
        included: false,
    }));
}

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

    it("pre-selects only the parts the AI is highly confident about", () => {
        const suggestions = MOCK_PARTS_HONDA_CIVIC_2015.parts;
        const parts = createReviewedParts(suggestions);

        parts.forEach((part, i) => {
            expect(part.included).toBe(suggestions[i].confidence === "high");
        });
    });

    it("starts every part in the default condition", () => {
        const parts = createReviewedParts(
            MOCK_PARTS_HONDA_CIVIC_2015.parts
        );

        expect(parts.every((part) => part.condition === DEFAULT_CONDITION)).toBe(true);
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
        expect(getReviewSummary(unselected())).toEqual({
            selectedCount: 0,
            totalValue: 0,
        });
    });

    it("only includes selected parts in the total", () => {
        const parts = unselected();

        parts[0].included = true;

        expect(getReviewSummary(parts)).toEqual({
            selectedCount: 1,
            totalValue: 1250,
        });
    });

    it("reflects edited prices in the total", () => {
        const parts = unselected();

        parts[0].included = true;
        parts[0].price = 1000;

        expect(getReviewSummary(parts)).toEqual({
            selectedCount: 1,
            totalValue: 1000,
        });
    });

    it("includes manually added parts in the total", () => {
        const parts = unselected();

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

describe("partProblem", () => {
    const part = (overrides: Partial<ReviewedPart>): ReviewedPart => ({
        id: "p",
        title: "Headlight",
        category: "Headlight",
        price: 120,
        condition: "used_good",
        included: true,
        aiSuggested: true,
        suggestion: null,
        ...overrides,
    });

    it("accepts a complete part", () => {
        expect(partProblem(part({}))).toBeNull();
    });

    it("names the first thing that's missing", () => {
        expect(partProblem(part({ title: "  " }))).toBe("title");
        expect(partProblem(part({ price: NaN }))).toBe("price");
        expect(partProblem(part({ price: 1.234 }))).toBe("price");
        expect(partProblem(part({ condition: null }))).toBe("condition");
    });

    it("checks prices against the cents column", () => {
        expect(isValidPrice(0)).toBe(true);
        expect(isValidPrice(19.99)).toBe(true);
        expect(isValidPrice(-1)).toBe(false);
        expect(isValidPrice(21474836.48)).toBe(false);
    });
});

describe("groupParts", () => {
    it("puts every category in exactly one group", () => {
        const grouped = PART_GROUPS.flatMap((group) => group.categories);
        expect([...grouped].sort()).toEqual([...PART_CATEGORIES].sort());
    });

    it("drops empty groups and keeps every part", () => {
        const parts = createReviewedParts(MOCK_PARTS_HONDA_CIVIC_2015.parts);
        const groups = groupParts(parts);

        expect(groups.every((group) => group.parts.length > 0)).toBe(true);
        expect(groups.flatMap((group) => group.parts)).toHaveLength(parts.length);
    });
});

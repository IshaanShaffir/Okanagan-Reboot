import type { SuggestedPart } from "./schema";
import type { PartCategory } from "./categories";

export type ReviewCondition =
    | "new"
    | "used_good"
    | "used_fair"
    | "for_parts";

export interface ReviewedPart {
    id: string;
    title: string;
    category: PartCategory;
    price: number;
    condition: ReviewCondition | null;
    included: boolean;
    aiSuggested: boolean;
    suggestion: SuggestedPart | null;
}

// Convert AI suggestions into editable parts.
export function createReviewedParts(
    parts: SuggestedPart[]
): ReviewedPart[] {
    return parts.map((part, index) => ({
        id: `ai-${index}`,
        title: part.name,
        category: part.category,
        price: Math.round((part.price_min + part.price_max) / 2),
        condition: null,
        included: false,
        aiSuggested: true,
        suggestion: part,
    }));
}

// Calculate the number and total value of selected parts.
export function getReviewSummary(parts: ReviewedPart[]) {
    const selected = parts.filter((part) => part.included);

    return {
        selectedCount: selected.length,
        totalValue: selected.reduce(
            (total, part) =>
                total + (
                    Number.isFinite(part.price) && part.price >= 0
                        ? part.price
                        : 0
                ),
            0
        ),
    };
}
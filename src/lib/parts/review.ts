import type { SuggestedPart } from "./schema";
import { PART_CATEGORIES, type PartCategory } from "./categories";

export type ReviewCondition =
    | "new"
    | "used_good"
    | "used_fair"
    | "for_parts";

export const CONDITION_OPTIONS: { value: ReviewCondition; label: string }[] = [
    { value: "new", label: "New" },
    { value: "used_good", label: "Used – good" },
    { value: "used_fair", label: "Used – fair" },
    { value: "for_parts", label: "For parts" },
];

/** What most parts pulled off a running donor car are; the seller changes the rest. */
export const DEFAULT_CONDITION: ReviewCondition = "used_good";

/** The listings table's price column is a 32-bit integer of cents. */
export const MAX_PRICE = 21474836.47;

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

// Convert AI suggestions into editable parts. The ones the AI is sure the vehicle has
// start selected, so the seller's job is mostly unticking what's missing or damaged.
export function createReviewedParts(
    parts: SuggestedPart[]
): ReviewedPart[] {
    return parts.map((part, index) => ({
        id: `ai-${index}`,
        title: part.name,
        category: part.category,
        price: Math.round((part.price_min + part.price_max) / 2),
        condition: DEFAULT_CONDITION,
        included: part.confidence === "high",
        aiSuggested: true,
        suggestion: part,
    }));
}

export function isValidPrice(price: number): boolean {
    return (
        Number.isFinite(price) &&
        price >= 0 &&
        price <= MAX_PRICE &&
        /^\d+(\.\d{1,2})?$/.test(String(price))
    );
}

/** Why a selected part can't be published yet, or null when it's ready. */
export function partProblem(part: ReviewedPart): "title" | "price" | "condition" | null {
    const title = part.title.trim();
    if (title.length === 0 || title.length > 120) return "title";
    if (!isValidPrice(part.price)) return "price";
    if (part.condition === null) return "condition";
    return null;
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

/** The review screen's sections: the #12 categories in seven broad groups. */
export const PART_GROUPS: { label: string; categories: readonly PartCategory[] }[] = [
    {
        label: "Engine & cooling",
        categories: ["Engine", "Cylinder Head", "Intake Manifold", "Exhaust Manifold", "Radiator", "Water Pump", "Turbocharger", "Fuel Pump", "Oil Pan", "Cooling Fan"],
    },
    {
        label: "Transmission & drivetrain",
        categories: ["Transmission", "Clutch", "Differential", "Drive Shaft", "CV Axle"],
    },
    {
        label: "Electrical & lighting",
        categories: ["Alternator", "Starter", "Battery", "Headlight", "Tail Light", "Fog Light", "Engine Control Module", "Wiring Harness"],
    },
    {
        label: "Body & glass",
        categories: ["Hood", "Door", "Fender", "Bumper Cover", "Side Mirror", "Trunk Lid", "Tailgate", "Grille", "Windshield", "Window Glass"],
    },
    {
        label: "Interior",
        categories: ["Seat", "Steering Wheel", "Dashboard", "Instrument Cluster", "Infotainment System", "Centre Console"],
    },
    {
        label: "Suspension & steering",
        categories: ["Shock Absorber", "Strut", "Control Arm", "Steering Rack", "Coil Spring"],
    },
    {
        label: "Brakes & wheels",
        categories: ["Brake Caliper", "Brake Rotor", "Brake Pads", "Wheel", "Tire", "Wheel Hub"],
    },
];

/** Parts split into PART_GROUPS order, empty groups dropped, AI order kept within each. */
export function groupParts(parts: ReviewedPart[]): { label: string; parts: ReviewedPart[] }[] {
    return PART_GROUPS.map((group) => ({
        label: group.label,
        parts: parts.filter((part) => group.categories.includes(part.category)),
    })).filter((group) => group.parts.length > 0);
}

/** Every category, for the "add a part" picker. */
export const ALL_CATEGORIES: readonly PartCategory[] = PART_CATEGORIES;

"use client";

import { useState } from "react";
import { AiNoticeBanner } from "@/components/ai-notice-banner";
import {
    Card,
    CardHeader,
    CardTitle,
    CardContent,
} from "@/components/ui/card";
import type { AiPartsResponse } from "@/lib/parts/schema";
import { PART_CATEGORIES } from "@/lib/parts/categories";
import type { PartCategory } from "@/lib/parts/categories";
import {
    createReviewedParts,
    getReviewSummary,
} from "@/lib/parts/review";
import { Input } from "@/components/ui/input";
import type {
    ReviewedPart,
    ReviewCondition,
} from "@/lib/parts/review";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface PartsReviewProps {
    data: AiPartsResponse;
    vehicleId: string;
}

export function PartsReview({ data, vehicleId }: PartsReviewProps) {
    const [parts, setParts] = useState(() =>
        createReviewedParts(data.parts)
    );
    const [showAddForm, setShowAddForm] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [publishError, setPublishError] = useState<string | null>(null);
    const [publishedListings, setPublishedListings] = useState<
        { id: string; title: string }[]
    >([]);
    const [manualTitle, setManualTitle] = useState("");
    const [manualCategory, setManualCategory] = useState<PartCategory | "">("");
    const [manualPrice, setManualPrice] = useState("");
    const [manualCondition, setManualCondition] = useState<ReviewCondition | "">("");
    function togglePart(id: string) {
        setParts((currentParts) =>
            currentParts.map((part) =>
                part.id === id
                    ? { ...part, included: !part.included }
                    : part
            )
        );
    }
    function updatePart(id: string, updates: Partial<ReviewedPart>) {
        setParts((currentParts) =>
            currentParts.map((part) =>
                part.id === id ? { ...part, ...updates } : part
            )
        );
    }

    function addManualPart() {
        const price = Number(manualPrice);

        if (
            !manualTitle.trim() ||
            !manualCategory ||
            manualPrice.trim() === "" ||
            !Number.isFinite(price) ||
            price < 0 ||
            price > 21474836.47 ||
            !/^\d+(\.\d{1,2})?$/.test(manualPrice) ||
            !manualCondition
        ) {
            return;
        }

        const newPart: ReviewedPart = {
            id: crypto.randomUUID(),
            title: manualTitle.trim(),
            category: manualCategory,
            price: price,
            condition: manualCondition,
            included: true,
            aiSuggested: false,
            suggestion: null,
        };

        setParts((currentParts) => [...currentParts, newPart]);

        setManualTitle("");
        setManualCategory("");
        setManualPrice("");
        setManualCondition("");
        setShowAddForm(false);
    }

    const { selectedCount, totalValue } = getReviewSummary(parts);

    const selectedParts = parts.filter((part) => part.included);

    const canPublish =
        selectedParts.length > 0 &&
        selectedParts.length <= 100 &&
        selectedParts.every(
            (part) =>
                part.title.trim().length > 0 &&
                part.title.trim().length <= 120 &&
                Number.isFinite(part.price) &&
                part.price >= 0 &&
                part.price <= 21474836.47 &&
                /^\d+(\.\d{1,2})?$/.test(String(part.price)) &&
                part.condition !== null
        );

    async function handlePublish() {
        if (!canPublish || isPublishing || publishedListings.length > 0) {
            return;
        }

        setIsPublishing(true);
        setPublishError(null);

        try {
            const response = await fetch("/api/listings/publish", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    vehicleId,
                    parts: selectedParts.map((part) => ({
                        title: part.title.trim(),
                        category: part.category,
                        priceCents: Math.round(part.price * 100),
                        condition: part.condition,
                        aiSuggested: part.aiSuggested,
                        fitYearMin: part.suggestion?.fit_year_min ?? null,
                        fitYearMax: part.suggestion?.fit_year_max ?? null,
                    })),
                }),
            });

            const body = await response.json();

            if (!response.ok) {
                throw new Error(body.error || "Failed to publish listings");
            }

            setPublishedListings(body.listings);
        } catch (error) {
            setPublishError(
                error instanceof Error
                    ? error.message
                    : "Failed to publish listings"
            );
        } finally {
            setIsPublishing(false);
        }
    }

    const isManualFormValid =
        manualTitle.trim().length > 0 &&
        manualCategory !== "" &&
        manualPrice.trim() !== "" &&
        Number.isFinite(Number(manualPrice)) &&
        Number(manualPrice) >= 0 &&
        Number(manualPrice) <= 21474836.47 &&
        /^\d+(\.\d{1,2})?$/.test(manualPrice) &&
        manualCondition !== "";

    if (publishedListings.length > 0) {
        return (
            <div className="mx-auto max-w-2xl space-y-6 px-4 py-16">
                <h1 className="text-3xl font-bold text-primary">
                    Listings published successfully!
                </h1>

                <p className="text-muted-foreground">
                    You successfully published {publishedListings.length}{" "}
                    {publishedListings.length === 1 ? "listing" : "listings"}.
                </p>

                <Card>
                    <CardHeader>
                        <CardTitle>Your published parts</CardTitle>
                    </CardHeader>

                    <CardContent>
                        <ul className="space-y-2">
                            {publishedListings.map((listing) => (
                                <li key={listing.id}>
                                    {listing.title}
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>

                <div className="flex flex-wrap gap-3">
                    <Button asChild>
                        <Link href="/dashboard">View my listings</Link>
                    </Button>

                    <Button variant="outline" asChild>
                        <Link href="/sell">Sell more parts</Link>
                    </Button>
                </div>
            </div>
        );
    }
    return (
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
            <div>
                <h1 className="text-3xl font-bold">
                    Review your parts
                </h1>

                <p className="mt-2 text-muted-foreground">
                    {data.vehicle.year} {data.vehicle.make}{" "}
                    {data.vehicle.model}
                </p>

                <p className="text-sm text-muted-foreground">
                    Review the suggested parts before publishing
                    your listings.
                </p>
            </div>

            <AiNoticeBanner />

            <Card className="sticky top-4 z-10 border-primary/30 bg-background shadow-sm">
                <CardContent className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-sm text-muted-foreground">
                            Selected parts
                        </p>
                        <p className="text-2xl font-bold">
                            {selectedCount} of {parts.length}
                        </p>
                    </div>

                    <div className="text-right">
                        <p className="text-sm text-muted-foreground">
                            Total listing value
                        </p>
                        <p className="text-2xl font-bold text-primary">
                            {totalValue.toLocaleString("en-CA", {
                                style: "currency",
                                currency: "CAD",
                            })}
                        </p>
                    </div>
                    <div className="mt-4 space-y-2">
                        <Button
                            className="w-full"
                            onClick={handlePublish}
                            disabled={
                                !canPublish ||
                                isPublishing ||
                                publishedListings.length > 0
                            }
                        >
                            {isPublishing
                                ? "Publishing..."
                                : `Publish ${selectedCount} ${selectedCount === 1 ? "Listing" : "Listings"
                                }`}
                        </Button>

                        {selectedCount > 0 && !canPublish && (
                            <p className="text-sm text-muted-foreground">
                                Ensure every selected part has a valid title,
                                price, and condition before publishing.
                            </p>
                        )}

                        {publishError && (
                            <p role="alert" className="text-sm text-destructive">
                                {publishError}
                            </p>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Button variant="outline" onClick={() => setShowAddForm(!showAddForm)}>
                {showAddForm
                    ? "Cancel"
                    : "+ Add a car part the AI missed"}
            </Button>
            {showAddForm && (
                <Card>
                    <CardHeader>
                        <CardTitle>Add a part manually</CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        <label className="block space-y-2">
                            <span className="text-sm font-medium">
                                Listing title
                            </span>
                            <Input
                                value={manualTitle}
                                maxLength={120}
                                placeholder="Enter part name"
                                onChange={(event) =>
                                    setManualTitle(event.target.value)
                                }
                            />
                        </label>

                        <label className="block space-y-2">
                            <span className="text-sm font-medium">
                                Category
                            </span>
                            <select
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                value={manualCategory}
                                onChange={(event) =>
                                    setManualCategory(
                                        event.target.value as PartCategory | ""
                                    )
                                }
                            >
                                <option value="">Select category</option>
                                {PART_CATEGORIES.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="block space-y-2">
                            <span className="text-sm font-medium">
                                Price (CAD)
                            </span>
                            <Input
                                type="number"
                                min={0}
                                step={0.01}
                                placeholder="0.00"
                                value={manualPrice}
                                onChange={(event) => {
                                    const value = event.target.value;

                                    if (value === "" || Number(value) >= 0) {
                                        setManualPrice(value);
                                    }
                                }}
                            />
                        </label>

                        <label className="block space-y-2">
                            <span className="text-sm font-medium">
                                Condition
                            </span>
                            <select
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                value={manualCondition}
                                onChange={(event) =>
                                    setManualCondition(
                                        event.target.value as ReviewCondition | ""
                                    )
                                }
                            >
                                <option value="">Select condition</option>
                                <option value="new">New</option>
                                <option value="used_good">Used - Good</option>
                                <option value="used_fair">Used - Fair</option>
                                <option value="for_parts">For parts</option>
                            </select>
                        </label>

                        <Button
                            onClick={addManualPart}
                            disabled={!isManualFormValid}
                        >
                            Add Part
                        </Button>

                        {!isManualFormValid && (
                            <p className="text-sm text-muted-foreground">
                                Complete all fields and enter a valid price
                                with up to two decimal places.
                            </p>
                        )}

                    </CardContent>
                </Card>
            )}
            {PART_CATEGORIES.map((category) => {
                const categoryParts = parts.filter(
                    (part) => part.category === category
                );

                if (categoryParts.length === 0) {
                    return null;
                }

                return (
                    <section key={category} className="space-y-3">
                        <h2 className="text-xl font-semibold">
                            {category}
                        </h2>

                        {categoryParts.map((part) => (
                            <Card key={part.id}>
                                <CardHeader>
                                    <div className="flex items-center justify-between gap-4">
                                        <CardTitle>{part.title}</CardTitle>

                                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={part.included}
                                                onChange={() => togglePart(part.id)}
                                                className="size-4 accent-primary"
                                            />
                                            Include part
                                        </label>
                                    </div>
                                </CardHeader>

                                <CardContent>
                                    <div className="mb-4 grid gap-4 sm:grid-cols-3">
                                        <label className="space-y-2">
                                            <span className="text-sm font-medium">
                                                Listing title
                                            </span>
                                            <Input
                                                value={part.title}
                                                maxLength={120}
                                                onChange={(event) =>
                                                    updatePart(part.id, {
                                                        title: event.target.value,
                                                    })
                                                }
                                            />
                                        </label>

                                        <label className="space-y-2">
                                            <span className="text-sm font-medium">
                                                Price (CAD)
                                            </span>
                                            <Input
                                                type="number"
                                                min={0}
                                                max={21474836.47}
                                                step={0.01}
                                                value={Number.isNaN(part.price) ? "" : part.price}
                                                placeholder="0.00"
                                                onChange={(event) => {
                                                    const value = event.target.value;

                                                    updatePart(part.id, {
                                                        price: value === "" ? NaN : Number(value),
                                                    });
                                                }}
                                            />
                                        </label>

                                        <label className="space-y-2">
                                            <span className="text-sm font-medium">
                                                Condition
                                            </span>
                                            <select
                                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                                value={part.condition ?? ""}
                                                onChange={(event) =>
                                                    updatePart(part.id, {
                                                        condition:
                                                            (event.target.value as ReviewCondition) || null,
                                                    })
                                                }
                                            >
                                                <option value="">Select condition</option>
                                                <option value="new">New</option>
                                                <option value="used_good">Used - Good</option>
                                                <option value="used_fair">Used - Fair</option>
                                                <option value="for_parts">For parts</option>
                                            </select>
                                        </label>
                                    </div>

                                    {part.suggestion && (
                                        <div className="space-y-2">
                                            <p>
                                                AI price range: $
                                                {part.suggestion.price_min} – $
                                                {part.suggestion.price_max}
                                            </p>

                                            <p className="capitalize">
                                                AI confidence:{" "}
                                                {part.suggestion.confidence}
                                            </p>

                                            {part.suggestion.notes && (
                                                <p className="text-sm text-muted-foreground">
                                                    {part.suggestion.notes}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </section>
                );
            })}
        </div>
    );
}
"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Camera, Check, Loader2, Plus, Search } from "lucide-react";
import { AiNoticeBanner } from "@/components/ai-notice-banner";
import { PartIcon } from "@/components/landing/part-icon";
import { Button } from "@/components/ui/button";
import { displayMake } from "@/lib/landing/landing";
import type { AiPartsResponse } from "@/lib/parts/schema";
import type { PartCategory } from "@/lib/parts/categories";
import {
    ALL_CATEGORIES,
    CONDITION_OPTIONS,
    DEFAULT_CONDITION,
    createReviewedParts,
    getReviewSummary,
    groupParts,
    isValidPrice,
    partProblem,
    type ReviewCondition,
    type ReviewedPart,
} from "@/lib/parts/review";
import { cn } from "@/lib/utils";

interface PartsReviewProps {
    data: AiPartsResponse;
    vehicleId: string;
}

const MAX_LISTINGS = 100;

const cad = (value: number) =>
    value.toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });

export function PartsReview({ data, vehicleId }: PartsReviewProps) {
    const [parts, setParts] = React.useState(() => createReviewedParts(data.parts));
    const [filter, setFilter] = React.useState("");
    const [adding, setAdding] = React.useState(false);
    const [isPublishing, setIsPublishing] = React.useState(false);
    const [publishError, setPublishError] = React.useState<string | null>(null);
    const [attempted, setAttempted] = React.useState(false);
    const [published, setPublished] = React.useState<{ id: string; title: string }[]>([]);

    function updatePart(id: string, updates: Partial<ReviewedPart>) {
        setParts((current) => current.map((part) => (part.id === id ? { ...part, ...updates } : part)));
    }

    function setIncluded(ids: string[], included: boolean) {
        const set = new Set(ids);
        setParts((current) => current.map((part) => (set.has(part.id) ? { ...part, included } : part)));
    }

    const { selectedCount, totalValue } = getReviewSummary(parts);
    const selected = parts.filter((part) => part.included);
    const problems = selected.filter((part) => partProblem(part) !== null);
    const canPublish = selected.length > 0 && selected.length <= MAX_LISTINGS && problems.length === 0;

    const query = filter.trim().toLowerCase();
    const visible = query
        ? parts.filter((part) => `${part.title} ${part.category}`.toLowerCase().includes(query))
        : parts;
    const groups = groupParts(visible);

    async function handlePublish() {
        setAttempted(true);
        if (!canPublish || isPublishing) return;

        setIsPublishing(true);
        setPublishError(null);
        try {
            const response = await fetch("/api/listings/publish", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    vehicleId,
                    parts: selected.map((part) => ({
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
            if (!response.ok) throw new Error(body.error || "Failed to publish listings");
            setPublished(body.listings);
            window.scrollTo({ top: 0 });
        } catch (error) {
            setPublishError(error instanceof Error ? error.message : "Failed to publish listings");
        } finally {
            setIsPublishing(false);
        }
    }

    const vehicleName = [data.vehicle.year, data.vehicle.make && displayMake(data.vehicle.make), data.vehicle.model]
        .filter(Boolean)
        .join(" ");

    if (published.length > 0) {
        return <PublishedScreen vehicleName={vehicleName} listings={published} />;
    }

    return (
        <div className="mx-auto w-full max-w-4xl px-4 pt-10 pb-36 sm:pt-14">
            <Steps current={2} />

            <header className="mt-8 space-y-2">
                <h1 className="font-display text-4xl sm:text-5xl">{vehicleName}</h1>
                <p className="text-lg text-muted-foreground">
                    Tick the parts you can sell. We&apos;ve picked the ones this car almost certainly has.
                </p>
            </header>

            <AiNoticeBanner
                variant="compact"
                description="Prices and fit years are estimates. Untick anything missing or damaged."
                className="mt-5 rounded-xl px-4 py-3 text-sm"
            />

            <div className="mt-8 flex items-center gap-1 sm:gap-3">
                <label className="relative mr-1 min-w-0 flex-1">
                    <span className="sr-only">Filter parts</span>
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input
                        value={filter}
                        onChange={(event) => setFilter(event.target.value)}
                        placeholder="Filter parts"
                        className="h-10 w-full rounded-xl border border-input bg-card pr-3 pl-9 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
                    />
                </label>
                <Button variant="ghost" size="sm" className="h-10 px-3" onClick={() => setIncluded(parts.map((p) => p.id), true)}>
                    Select all
                </Button>
                <Button variant="ghost" size="sm" className="h-10 px-3" onClick={() => setIncluded(parts.map((p) => p.id), false)}>
                    Clear
                </Button>
            </div>

            <div className="mt-6 space-y-8">
                {groups.map((group) => {
                    const groupSelected = group.parts.filter((part) => part.included).length;
                    const allOn = groupSelected === group.parts.length;
                    return (
                        <section key={group.label} aria-labelledby={`group-${group.label}`}>
                            <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                                <h2 id={`group-${group.label}`} className="eyebrow text-foreground/80">
                                    {group.label}
                                    <span className="ml-2 tracking-normal text-muted-foreground normal-case">
                                        {groupSelected}/{group.parts.length}
                                    </span>
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setIncluded(group.parts.map((p) => p.id), !allOn)}
                                    className="text-xs font-medium text-primary hover:underline"
                                >
                                    {allOn ? "Clear group" : "Select group"}
                                </button>
                            </div>
                            <ul className="divide-y divide-foreground/10 overflow-hidden rounded-2xl border border-foreground/10 bg-card/70">
                                {group.parts.map((part) => (
                                    <PartRow
                                        key={part.id}
                                        part={part}
                                        showProblem={attempted}
                                        onChange={(updates) => updatePart(part.id, updates)}
                                    />
                                ))}
                            </ul>
                        </section>
                    );
                })}
                {groups.length === 0 && (
                    <p className="py-10 text-center text-sm text-muted-foreground">No parts match “{filter}”.</p>
                )}
            </div>

            <div className="mt-6">
                {adding ? (
                    <AddPartRow
                        onAdd={(part) => {
                            setParts((current) => [...current, part]);
                            setAdding(false);
                            setFilter("");
                        }}
                        onCancel={() => setAdding(false)}
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => setAdding(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-foreground/20 py-4 text-sm font-medium text-foreground/80 transition-colors hover:border-primary/60 hover:text-primary"
                    >
                        <Plus className="size-4" aria-hidden="true" />
                        Add a part we missed
                    </button>
                )}
            </div>

            <PublishBar
                count={selectedCount}
                total={totalValue}
                problemCount={problems.length}
                tooMany={selected.length > MAX_LISTINGS}
                showProblems={attempted}
                error={publishError}
                busy={isPublishing}
                onPublish={handlePublish}
            />
        </div>
    );
}

function Steps({ current }: { current: 1 | 2 | 3 }) {
    const steps = ["Vehicle", "Choose parts", "Live"];
    return (
        <ol className="flex items-center gap-2 text-xs font-medium sm:gap-3 sm:text-sm" aria-label="Progress">
            {steps.map((label, i) => {
                const step = i + 1;
                const done = step < current;
                const active = step === current;
                return (
                    <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={active ? "step" : undefined}>
                        <span
                            className={cn(
                                "flex size-6 items-center justify-center rounded-full border text-[11px] font-bold",
                                done && "border-primary bg-primary text-primary-foreground",
                                active && "border-primary text-primary",
                                !done && !active && "border-foreground/20 text-muted-foreground"
                            )}
                        >
                            {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : step}
                        </span>
                        <span className={cn(active ? "text-foreground" : "text-muted-foreground")}>{label}</span>
                        {step < steps.length && <span className="h-px w-6 bg-foreground/15 sm:w-10" aria-hidden="true" />}
                    </li>
                );
            })}
        </ol>
    );
}

const fieldClass =
    "h-9 rounded-lg border border-input bg-background/40 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";

function PartRow({
    part,
    showProblem,
    onChange,
}: {
    part: ReviewedPart;
    showProblem: boolean;
    onChange: (updates: Partial<ReviewedPart>) => void;
}) {
    const problem = part.included && showProblem ? partProblem(part) : null;
    const suggestion = part.suggestion;
    const checkboxId = `include-${part.id}`;

    return (
        <li
            className={cn(
                "flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 transition-colors sm:flex-nowrap sm:px-4",
                part.included ? "bg-primary/[0.04]" : "opacity-60 hover:opacity-90"
            )}
        >
            <input
                id={checkboxId}
                type="checkbox"
                checked={part.included}
                onChange={(event) => onChange({ included: event.target.checked })}
                className="peer sr-only"
            />
            <label
                htmlFor={checkboxId}
                className={cn(
                    "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
                    part.included ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30 hover:border-primary"
                )}
            >
                {part.included && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
                <span className="sr-only">Include {part.title}</span>
            </label>

            <PartIcon category={part.category} className="hidden size-10 sm:flex" />

            <div className="min-w-0 flex-1 basis-40">
                <input
                    aria-label="Listing title"
                    value={part.title}
                    maxLength={120}
                    onChange={(event) => onChange({ title: event.target.value, included: true })}
                    className={cn(
                        "-mx-1.5 w-full truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold outline-none hover:border-input focus-visible:border-ring",
                        problem === "title" && "border-destructive"
                    )}
                />
                <p className="truncate px-0 text-xs text-muted-foreground">
                    {suggestion ? (
                        <>
                            AI range {cad(suggestion.price_min)}–{cad(suggestion.price_max)}
                            {suggestion.notes ? ` · ${suggestion.notes}` : ""}
                        </>
                    ) : (
                        <>{part.category} · added by you</>
                    )}
                </p>
            </div>

            <select
                aria-label="Condition"
                value={part.condition ?? ""}
                onChange={(event) =>
                    onChange({ condition: (event.target.value as ReviewCondition) || null, included: true })
                }
                className={cn(fieldClass, "w-[8.5rem] px-2", problem === "condition" && "border-destructive")}
            >
                {part.condition === null && <option value="">Condition</option>}
                {CONDITION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>

            <PriceInput
                value={part.price}
                invalid={problem === "price"}
                onChange={(price) => onChange({ price, included: true })}
            />
        </li>
    );
}

function PriceInput({
    value,
    invalid,
    onChange,
    id,
}: {
    value: number;
    invalid?: boolean;
    onChange: (price: number) => void;
    id?: string;
}) {
    return (
        <label className="relative">
            <span className="sr-only">Price in Canadian dollars</span>
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <input
                id={id}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={Number.isNaN(value) ? "" : value}
                placeholder="0"
                onChange={(event) => onChange(event.target.value === "" ? NaN : Number(event.target.value))}
                className={cn(fieldClass, "w-24 pr-2 pl-6 text-right font-semibold tabular-nums", invalid && "border-destructive")}
            />
        </label>
    );
}

function AddPartRow({ onAdd, onCancel }: { onAdd: (part: ReviewedPart) => void; onCancel: () => void }) {
    const [title, setTitle] = React.useState("");
    const [category, setCategory] = React.useState<PartCategory | "">("");
    const [price, setPrice] = React.useState(NaN);
    const [condition, setCondition] = React.useState<ReviewCondition>(DEFAULT_CONDITION);

    const valid = title.trim().length > 0 && category !== "" && isValidPrice(price);

    function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!valid) return;
        onAdd({
            id: crypto.randomUUID(),
            title: title.trim(),
            category,
            price,
            condition,
            included: true,
            aiSuggested: false,
            suggestion: null,
        });
    }

    return (
        <form
            onSubmit={submit}
            className="space-y-3 rounded-2xl border border-primary/30 bg-card/70 p-4"
            aria-label="Add a part"
        >
            <div className="flex flex-wrap items-center gap-3">
                <input
                    autoFocus
                    aria-label="Part name"
                    value={title}
                    maxLength={120}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Part name, e.g. Roof rack"
                    className={cn(fieldClass, "min-w-0 flex-1 basis-48 px-3")}
                />
                <select
                    aria-label="Category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value as PartCategory | "")}
                    className={cn(fieldClass, "w-44 px-2")}
                >
                    <option value="">Category</option>
                    {ALL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                            {c}
                        </option>
                    ))}
                </select>
                <select
                    aria-label="Condition"
                    value={condition}
                    onChange={(event) => setCondition(event.target.value as ReviewCondition)}
                    className={cn(fieldClass, "w-[8.5rem] px-2")}
                >
                    {CONDITION_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
                <PriceInput value={price} onChange={setPrice} />
            </div>
            <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onCancel}>
                    Cancel
                </Button>
                <Button type="submit" disabled={!valid} className="px-4 font-semibold">
                    <Plus aria-hidden="true" />
                    Add part
                </Button>
            </div>
        </form>
    );
}

function PublishBar({
    count,
    total,
    problemCount,
    tooMany,
    showProblems,
    error,
    busy,
    onPublish,
}: {
    count: number;
    total: number;
    problemCount: number;
    tooMany: boolean;
    showProblems: boolean;
    error: string | null;
    busy: boolean;
    onPublish: () => void;
}) {
    const message = error
        ? error
        : tooMany
          ? `You can publish up to ${MAX_LISTINGS} parts at once.`
          : showProblems && problemCount > 0
            ? `${problemCount} ${problemCount === 1 ? "part needs" : "parts need"} a name, price or condition.`
            : null;

    return (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-foreground/10 bg-background/85 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                    <p className="font-heading tracking-tight text-lg font-semibold">
                        {count} {count === 1 ? "part" : "parts"}
                        <span className="text-muted-foreground"> · </span>
                        <span className="text-primary">{cad(total)}</span>
                    </p>
                    {message ? (
                        <p role="alert" className="text-xs text-destructive">
                            {message}
                        </p>
                    ) : (
                        <p className="hidden text-xs text-muted-foreground sm:block">
                            You can edit or unpublish any of these later.
                        </p>
                    )}
                </div>
                <Button
                    size="lg"
                    onClick={onPublish}
                    disabled={count === 0 || busy}
                    className="h-11 rounded-full px-6 text-base font-semibold"
                >
                    {busy ? (
                        <>
                            <Loader2 className="animate-spin" aria-hidden="true" /> Publishing…
                        </>
                    ) : (
                        <>
                            Publish {count > 0 ? count : ""} {count === 1 ? "listing" : "listings"}
                            <ArrowRight aria-hidden="true" />
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}

function PublishedScreen({ vehicleName, listings }: { vehicleName: string; listings: { id: string; title: string }[] }) {
    return (
        <div className="mx-auto w-full max-w-2xl px-4 py-14 sm:py-20">
            <Steps current={3} />
            <div className="mt-10 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-7" strokeWidth={3} aria-hidden="true" />
            </div>
            <h1 className="mt-6 font-display text-4xl sm:text-5xl">You&apos;re live.</h1>
            <p className="mt-3 text-lg text-muted-foreground">
                {listings.length} {listings.length === 1 ? "part" : "parts"} from your {vehicleName} can now be found by
                buyers nearby.
            </p>

            <ul className="mt-8 max-h-80 divide-y divide-foreground/10 overflow-y-auto rounded-2xl border border-foreground/10 bg-card/70">
                {listings.map((listing) => (
                    <li key={listing.id}>
                        <Link
                            href={`/listings/${listing.id}`}
                            className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-foreground/5"
                        >
                            <span className="truncate">{listing.title}</span>
                            <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>

            <div className="mt-6 flex items-start gap-3 rounded-md border border-primary/20 bg-primary/[0.04] p-4 text-sm">
                <Camera className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <p>
                    <span className="font-semibold">Add a photo of each part.</span>{" "}
                    <span className="text-muted-foreground">
                        Buyers want to see the actual part. In your garage, tap a part&apos;s photo slot to
                        upload one.
                    </span>
                </p>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-11 rounded-full px-6 font-semibold">
                    <Link href="/dashboard">
                        Add part photos <ArrowRight aria-hidden="true" />
                    </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 rounded-full border-foreground/30 px-6 font-semibold">
                    <Link href="/sell">Sell another vehicle</Link>
                </Button>
            </div>
        </div>
    );
}

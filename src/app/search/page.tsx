import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { SearchX } from "lucide-react";
import { AiNoticeBanner } from "@/components/ai-notice-banner";
import { SearchResultsView } from "@/components/search-results-view";
import { SearchForm } from "@/components/search-form";
import { loadSearchCities } from "@/lib/search/cities";
import { SEARCH_EXAMPLES, exampleHref, exampleLabel } from "@/lib/search/examples";
import {
    countCategories,
    parseSearchParams,
    vehicleLabel as formatVehicle,
    resolveOriginCity,
    searchListings,
    type CityRow,
    type RawSearchParams,
    type SearchCriteria,
} from "@/lib/search/search";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";

export const metadata = {
    title: "Find parts · PartCycle",
};

export default function SearchPage({
    searchParams,
}: {
    searchParams: Promise<RawSearchParams>;
}) {
    return (
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:py-14">
            <PageHeader
                eyebrow="Marketplace"
                title="Find parts"
                description="Search used parts that fit your vehicle, from yards and private sellers across the Okanagan."
            />

            {/* searchParams is request data, so with cacheComponents it must be read inside Suspense. */}
            <Suspense fallback={<FormSkeleton />}>
                <SearchContent searchParams={searchParams} />
            </Suspense>
        </div>
    );
}

async function SearchContent({
    searchParams,
}: {
    searchParams: Promise<RawSearchParams>;
}) {
    await connection();

    const { values, criteria, errors, city } = parseSearchParams(
        await searchParams,
    );

    const { cities, profileCityId } = await loadSearchCities();
    const origin = resolveOriginCity(cities, city, profileCityId);

    if (
        city &&
        !cities.some((c) => c.name.toLowerCase() === city.toLowerCase())
    ) {
        errors.push("Select a valid city.");
    }

    if (criteria?.radius != null && !origin) {
        errors.push("Select a city before choosing a search radius.");
    }

    return (
        <>
            <SearchForm
                values={values}
                cities={cities.map((c) => c.name)}
                selectedCity={origin?.name ?? ""}
                showFilters
            />

            <div className="mt-8">
                {errors.length > 0 ? (
                    <ul
                        role="alert"
                        className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
                    >
                        {errors.map((error) => (
                            <li key={error}>{error}</li>
                        ))}
                    </ul>
                ) : criteria ? (
                    // Keyed so a new search shows the skeleton instead of the previous results.
                    <Suspense
                        key={JSON.stringify([criteria, origin?.id])}
                        fallback={<ResultsSkeleton />}
                    >
                        <SearchResults
                            criteria={criteria}
                            origin={origin}
                        />
                    </Suspense>
                ) : (
                    <StartPrompt />
                )}
            </div>
        </>
    );
}

async function SearchResults({
    criteria,
    origin,
}: {
    criteria: SearchCriteria;
    origin: CityRow | null;
}) {
    const supabase = await createClient();

    let outcome;

    try {
        outcome = await searchListings(supabase, criteria, origin);
    } catch (error) {
        console.error("Search failed", error);

        return (
            <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
                Something went wrong searching listings. Please try again.
            </p>
        );
    }

    const { match, results } = outcome;
    const vehicleLabel = formatVehicle(criteria);
    const browsing = !criteria.part;
    const categories = browsing ? countCategories(results) : [];
    // Links to the same search narrowed to one part (or widened back to all parts).
    const searchHref = (part: string) => {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries({
            year: criteria.year ? String(criteria.year) : "",
            make: criteria.make,
            model: criteria.model,
            part,
            city: origin?.name ?? "",
            radius: criteria.radius ? String(criteria.radius) : "",
            condition: criteria.condition ?? "",
        })) {
            if (value) params.set(key, value);
        }
        if (!origin) params.set("city", "");
        return `/search?${params}`;
    };
    const likelyCount = results.filter(
        (r) => r.fitment === "likely_compatible",
    ).length;

    return (
        <section aria-label="Search results" className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h2 className="font-heading text-lg font-semibold">
                    {browsing ? "All " : ""}
                    {results.length}{" "}
                    {results.length === 1 ? "part" : "parts"} for a{" "}
                    {vehicleLabel}

                    {results.length > 0 && criteria.year !== null && (
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                            {likelyCount} likely compatible
                        </span>
                    )}
                </h2>

                <p className="text-sm text-muted-foreground">
                    {origin ? (
                        <>
                            Straight-line distances from {origin.name}
                            {criteria.radius !== null &&
                                ` · Within ${criteria.radius} km`}
                        </>
                    ) : (
                        <>
                            Pick a city under &ldquo;Near&rdquo; to see distances
                        </>
                    )}
                </p>
            </div>

            {browsing ? (
                categories.length > 0 && (
                    <nav aria-label="Filter by part" className="flex flex-wrap gap-2">
                        <span className="inline-flex h-8 items-center border border-primary bg-primary px-3 font-mono text-[11px] tracking-[0.08em] text-primary-foreground uppercase">
                            All · {results.length}
                        </span>
                        {categories.map((category) => (
                            <Link
                                key={category.name}
                                href={searchHref(category.name)}
                                className="sweep inline-flex h-8 items-center gap-1.5 border border-foreground/15 px-3 font-mono text-[11px] tracking-[0.08em] uppercase"
                            >
                                {category.name}
                                <span className="opacity-60">{category.count}</span>
                            </Link>
                        ))}
                    </nav>
                )
            ) : (
                <p className="text-sm text-muted-foreground">
                {match ? (
                    <>
                        Showing{" "}
                        <span className="font-medium text-foreground">
                            {new Intl.ListFormat("en", {
                                type: "conjunction",
                            }).format(match.categories.map((c) => c.name))}
                        </span>{" "}
                        listings
                        {match.matchedTerm.toLowerCase() !==
                            criteria.part.toLowerCase() && (
                            <> (matched &ldquo;{criteria.part}&rdquo;)</>
                        )}
                        .
                    </>
                ) : (
                    <>
                        Couldn&apos;t match &ldquo;{criteria.part}&rdquo; to a
                        part category, so these are listings with it in the
                        title. Try a simpler name like &ldquo;headlight&rdquo;
                        or &ldquo;alternator&rdquo;.
                    </>
                )}
                </p>
            )}

            {criteria.year === null && results.length > 0 && (
                <p className="text-sm text-muted-foreground">
                    Add your year to see which parts are likely compatible.
                </p>
            )}

            {!browsing && (
                <Link
                    href={searchHref("")}
                    className="group inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.1em] text-primary uppercase"
                >
                    Browse every part for a {vehicleLabel}
                    <span className="transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span>
                </Link>
            )}

            {results.some((r) => r.listing.aiSuggested) && (
                <AiNoticeBanner
                    variant="compact"
                    description="Fit year ranges on AI-suggested listings are estimates. Confirm fitment with the seller before you buy."
                />
            )}

            {results.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
                    <SearchX
                        className="size-8 text-muted-foreground"
                        aria-hidden="true"
                    />

                    <p className="font-medium">
                        No {browsing ? "parts listed" : "matching listings"} for a {vehicleLabel}
                    </p>

                    <p className="max-w-md text-sm text-muted-foreground">
                        Try increasing your search radius, adjusting your
                        price or condition filters, or checking your vehicle
                        and part details.
                    </p>
                </div>
            ) : (
                <SearchResultsView
                    results={results}
                    origin={
                        origin
                            ? { lat: origin.lat, lng: origin.lng, name: origin.name }
                            : null
                    }
                    radiusKm={criteria.radius}
                />
            )}
        </section>
    );
}

function StartPrompt() {
    return (
        <div className="rounded-xl border border-dashed p-8 text-center">
            <p className="font-medium">
                Enter your vehicle, and the part you need
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
                Leave the part blank to browse everything listed for your
                vehicle.
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
                <span className="text-muted-foreground">Try:</span>

                <Link
                    href="/search?make=Honda&model=Civic"
                    className="rounded-full border border-primary/40 px-3 py-0.5 text-primary transition-colors hover:border-primary"
                >
                    All Honda Civic parts
                </Link>

                {SEARCH_EXAMPLES.map((example) => (
                    <Link
                        key={example.model}
                        href={exampleHref(example)}
                        className="rounded-full border px-3 py-0.5 transition-colors hover:border-primary hover:text-primary"
                    >
                        {exampleLabel(example)}
                    </Link>
                ))}
            </div>
        </div>
    );
}

function FormSkeleton() {
    return (
        <div className="h-[4.75rem] animate-pulse rounded-xl border bg-muted/50" />
    );
}

function ResultsSkeleton() {
    return (
        <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-busy="true"
            aria-label="Loading results"
        >
            {Array.from({ length: 6 }, (_, i) => (
                <div
                    key={i}
                    className="h-80 animate-pulse rounded-xl border bg-muted/50"
                />
            ))}
        </div>
    );
}
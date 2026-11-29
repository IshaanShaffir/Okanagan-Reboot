import { Suspense } from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { AiNoticeBanner } from "@/components/ai-notice-banner";
import { ListingCard } from "@/components/listing-card";
import { SearchForm } from "@/components/search-form";
import { getCurrentProfile } from "@/lib/auth/session";
import type { LatLng } from "@/lib/geo/distance";
import {
  parseSearchParams,
  searchListings,
  type RawSearchParams,
  type SearchCriteria,
} from "@/lib/search/search";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Find parts · PartCycle",
};

// Vehicles that the seed data (#37) and the demo VINs (#26) both cover.
const EXAMPLES = [
  { year: "2015", make: "Honda", model: "Civic", part: "headlight" },
  { year: "2011", make: "Ford", model: "F-150", part: "tailgate" },
  { year: "2018", make: "Tesla", model: "Model 3", part: "side mirror" },
];

export default function SearchPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:py-14">
      <div className="mb-6 space-y-2">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Find parts</h1>
        <p className="text-muted-foreground">
          Search used parts that fit your vehicle, from yards and private sellers across the Okanagan.
        </p>
      </div>

      {/* searchParams is request data, so with cacheComponents it must be read inside Suspense. */}
      <Suspense fallback={<FormSkeleton />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchContent({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { values, criteria, errors } = parseSearchParams(await searchParams);

  return (
    <>
      <SearchForm values={values} />

      <div className="mt-8">
        {errors.length > 0 ? (
          <ul role="alert" className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : criteria ? (
          // Keyed so a new search shows the skeleton instead of the previous results.
          <Suspense key={JSON.stringify(criteria)} fallback={<ResultsSkeleton />}>
            <SearchResults criteria={criteria} />
          </Suspense>
        ) : (
          <StartPrompt />
        )}
      </div>
    </>
  );
}

// Distances are measured from the signed-in buyer's profile city. #28 adds a city picker
// for everyone else.
async function getBuyerOrigin(): Promise<{ origin: LatLng; cityName: string } | null> {
  const profile = await getCurrentProfile();
  if (!profile?.city_id) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("cities")
    .select("name, lat, lng")
    .eq("id", profile.city_id)
    .maybeSingle();
  return data ? { origin: { lat: data.lat, lng: data.lng }, cityName: data.name } : null;
}

async function SearchResults({ criteria }: { criteria: SearchCriteria }) {
  const supabase = await createClient();
  const buyer = await getBuyerOrigin();

  let outcome;
  try {
    outcome = await searchListings(supabase, criteria, buyer?.origin ?? null);
  } catch (error) {
    console.error("Search failed", error);
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Something went wrong searching listings. Please try again.
      </p>
    );
  }

  const { match, results } = outcome;
  const vehicleLabel = `${criteria.year} ${criteria.make} ${criteria.model}`;
  const likelyCount = results.filter((r) => r.fitment === "likely_compatible").length;

  return (
    <section aria-label="Search results" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="font-heading text-lg font-semibold">
          {results.length} {results.length === 1 ? "part" : "parts"} for a {vehicleLabel}
          {results.length > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {likelyCount} likely compatible
            </span>
          )}
        </h2>
        <p className="text-sm text-muted-foreground">
          {buyer ? (
            <>Distances from {buyer.cityName}</>
          ) : (
            <>
              <Link href="/profile" className="underline underline-offset-2 hover:text-foreground">
                Set your city
              </Link>{" "}
              to see distances
            </>
          )}
        </p>
      </div>

      <p className="text-sm text-muted-foreground">
        {match ? (
          <>
            Showing{" "}
            <span className="font-medium text-foreground">
              {new Intl.ListFormat("en", { type: "conjunction" }).format(match.categories.map((c) => c.name))}
            </span>{" "}
            listings
            {match.matchedTerm.toLowerCase() !== criteria.part.toLowerCase() && (
              <> (matched &ldquo;{criteria.part}&rdquo;)</>
            )}
            .
          </>
        ) : (
          <>
            Couldn&apos;t match &ldquo;{criteria.part}&rdquo; to a part category, so these are listings with it in the
            title. Try a simpler name like &ldquo;headlight&rdquo; or &ldquo;alternator&rdquo;.
          </>
        )}
      </p>

      {results.some((r) => r.listing.aiSuggested) && (
        <AiNoticeBanner
          variant="compact"
          description="Fit year ranges on AI-suggested listings are estimates. Confirm fitment with the seller before you buy."
        />
      )}

      {results.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
          <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">No listings fit a {vehicleLabel} yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Check the make and model spelling, or try a different part. New parts get listed as sellers part out
            vehicles.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map(({ listing, fitment }) => (
            <li key={listing.id} className="flex">
              <ListingCard listing={listing} fitmentStatus={fitment} className="w-full" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StartPrompt() {
  return (
    <div className="rounded-xl border border-dashed p-8 text-center">
      <p className="font-medium">Enter your vehicle and the part you need</p>
      <p className="mt-1 text-sm text-muted-foreground">
        We&apos;ll show listings that likely fit, and flag the ones worth double-checking.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
        <span className="text-muted-foreground">Try:</span>
        {EXAMPLES.map((example) => (
          <Link
            key={example.model}
            href={`/search?${new URLSearchParams(example)}`}
            className="rounded-full border px-3 py-0.5 transition-colors hover:border-primary hover:text-primary"
          >
            {example.year} {example.make} {example.model} {example.part}
          </Link>
        ))}
      </div>
    </div>
  );
}

function FormSkeleton() {
  return <div className="h-[4.75rem] animate-pulse rounded-xl border bg-muted/50" />;
}

function ResultsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading results">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-xl border bg-muted/50" />
      ))}
    </div>
  );
}

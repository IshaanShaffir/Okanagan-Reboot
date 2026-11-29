import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowRight, Leaf, MapPin } from "lucide-react";
import { SearchForm } from "@/components/search-form";
import { Button } from "@/components/ui/button";
import { formatKg, hasImpact, toWeightKg } from "@/lib/impact/impact";
import { loadSearchCities } from "@/lib/search/cities";
import { SEARCH_EXAMPLES, exampleHref, exampleLabel } from "@/lib/search/examples";
import { resolveOriginCity } from "@/lib/search/search";
import { createClient } from "@/lib/supabase/server";

const STEPS = [
  { title: "Enter a VIN", body: "We decode the year, make, model and trim for you." },
  { title: "Review AI-suggested parts", body: "Keep what's really there, then set condition and price." },
  { title: "Buyers find them nearby", body: "Search by vehicle and part, with the closest listings first." },
];

export default function Home() {
  return (
    <div className="bg-muted/40">
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-10 sm:pt-20 sm:pb-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <MapPin className="size-3.5" aria-hidden="true" />
          Now serving the Okanagan
        </span>
        <h1 className="mt-5 max-w-3xl font-heading text-4xl leading-[1.05] font-bold tracking-tight sm:text-6xl">
          Used auto parts, found in minutes.
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Sellers enter a VIN and PartCycle drafts a full parts inventory. Buyers find parts that fit their
          vehicle, close to home.
        </p>

        <div className="mt-9">
          {/* The city list streams in; the cookie-based Supabase client can't run during prerender. */}
          <Suspense fallback={<SearchForm className="shadow-md" />}>
            <HeroSearchForm />
          </Suspense>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Try:</span>
            {SEARCH_EXAMPLES.map((example) => (
              <Link
                key={example.model}
                href={exampleHref(example)}
                className="rounded-full border bg-background px-3 py-0.5 transition-colors hover:border-primary hover:text-primary"
              >
                {exampleLabel(example)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <ImpactStrip />
      </Suspense>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 pb-12 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl bg-foreground p-8 text-background">
          <p className="text-xs font-semibold tracking-wider text-emerald-300 uppercase dark:text-emerald-700">
            For sellers
          </p>
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">Turn one VIN into dozens of listings</h2>
          <p className="leading-relaxed opacity-80">
            AI suggests every reusable part with a price range. You confirm what&apos;s really there, then publish.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-2 self-start">
            <Link href="/sell">
              Start with a VIN
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border bg-card p-8">
          <p className="text-xs font-semibold tracking-wider text-ai uppercase">Vehicle valuation</p>
          <h2 className="font-heading text-2xl font-bold sm:text-3xl">Sell it whole, part it out, or scrap it?</h2>
          <p className="leading-relaxed text-muted-foreground">
            Compare all three side by side, including labour and the parts that may not sell.
          </p>
          <Button asChild size="lg" variant="outline" className="mt-2 self-start">
            <Link href="/valuation">
              Estimate my vehicle
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="mb-5 font-heading text-2xl font-bold">How it works</h2>
        <ol className="grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3.5">
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary"
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <div>
                <p className="mb-1 font-semibold">{step.title}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

async function HeroSearchForm() {
  // Per-request (reads the session); see the cacheComponents note on /listings/[id].
  await connection();
  const { cities, profileCityId } = await loadSearchCities();
  const defaultCity = resolveOriginCity(cities, null, profileCityId);

  return (
    <SearchForm
      cities={cities.map((c) => c.name)}
      selectedCity={defaultCity?.name ?? ""}
      className="shadow-md"
    />
  );
}

async function ImpactStrip() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("marketplace_impact").maybeSingle<{
    saved_kg: number | string;
    sold_count: number;
    listed_kg: number | string;
    listed_count: number;
  }>();
  // A nice-to-have: if it fails, the landing page just goes without it.
  if (error) console.error("Failed to load marketplace impact", error);

  const savedKg = toWeightKg(data?.saved_kg) ?? 0;
  const listedKg = toWeightKg(data?.listed_kg) ?? 0;
  if (!hasImpact(savedKg) && !hasImpact(listedKg)) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-12">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-4 rounded-2xl border border-primary/20 bg-primary/5 px-6 py-5">
        <Leaf className="size-7 shrink-0 text-primary" aria-hidden="true" />
        {hasImpact(savedKg) && (
          <div>
            <p className="font-heading text-3xl font-bold text-primary">{formatKg(savedKg)}</p>
            <p className="text-sm text-muted-foreground">kept out of the scrapyard by parts sold here</p>
          </div>
        )}
        {hasImpact(listedKg) && (
          <div>
            <p className="font-heading text-3xl font-bold">{formatKg(listedKg)}</p>
            <p className="text-sm text-muted-foreground">of used parts available across the Okanagan</p>
          </div>
        )}
        <p className="text-xs text-muted-foreground sm:ms-auto sm:max-w-48 sm:text-right">
          Estimated from typical weights for each part type.
        </p>
      </div>
    </section>
  );
}

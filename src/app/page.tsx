import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CarFront,
  CircleCheckBig,
  Leaf,
  MapPin,
  Puzzle,
  Recycle,
  ScanLine,
} from "lucide-react";
import { SearchForm } from "@/components/search-form";
import { HeroTabs } from "@/components/landing/hero-tabs";
import { LocalSearch } from "@/components/landing/local-search";
import { PartIcon } from "@/components/landing/part-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKg, hasImpact, toWeightKg } from "@/lib/impact/impact";
import { formatDollars } from "@/lib/landing/landing";
import { PHOTOS } from "@/lib/landing/photos";
import { loadCategoryListings, loadRecentListings } from "@/lib/landing/queries";
import { loadSearchCities } from "@/lib/search/cities";
import { resolveOriginCity } from "@/lib/search/search";
import { createClient } from "@/lib/supabase/server";

// The "search locally" demo: one common part, plotted across the valley.
const LOCAL_PART = "Headlight";

const STEPS = [
  { title: "Decode the VIN", body: "Enter a VIN and we identify the year, make, model and trim.", Icon: ScanLine },
  { title: "Review the AI draft", body: "Confirm or remove suggested parts and set your prices.", Icon: CircleCheckBig },
  { title: "Get found locally", body: "Your listings go live for buyers nearby, closest first.", Icon: MapPin },
];

const OPTIONS = [
  { label: "Sell whole", body: "One sale, as is. Quickest to be done with it.", Icon: CarFront, accent: false },
  { label: "Part it out", body: "List every reusable part. Usually worth the most.", Icon: Puzzle, accent: true },
  { label: "Scrap", body: "Paid by weight. The floor, not the ceiling.", Icon: Recycle, accent: false },
];

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <Hero />

      <section aria-labelledby="recent-heading" className="border-y border-foreground/10 bg-card/30">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="recent-heading" className="eyebrow text-foreground/80">
              Recently listed parts
            </h2>
            <Link href="/search" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Browse all <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <Suspense fallback={<RecentSkeleton />}>
            <RecentParts />
          </Suspense>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center">
        <div className="space-y-3">
          <h2 className="font-display text-4xl sm:text-5xl">How it works</h2>
          <p className="text-lg text-muted-foreground">
            Get the parts you need, or give your old vehicle a second life.
          </p>
        </div>
        <ol className="grid gap-8 sm:grid-cols-3 sm:gap-0">
          {STEPS.map(({ title, body, Icon }, i) => (
            <li key={title} className="flex flex-col items-center px-5 text-center sm:border-l sm:border-foreground/15">
              <span className="flex size-8 items-center justify-center rounded-full border-2 border-primary/70 text-sm font-bold text-primary">
                {i + 1}
              </span>
              <Icon className="mt-4 size-11 text-primary" strokeWidth={1.5} aria-hidden="true" />
              <p className="mt-4 font-heading text-lg font-bold">{title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-foreground/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
          <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-card" />}>
            <LocalSearchSection />
          </Suspense>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-y border-foreground/10 bg-card/40">
        <div className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 md:block">
          <Image
            src={PHOTOS.junkyard.src}
            alt=""
            fill
            sizes="50vw"
            className="object-cover object-center opacity-45 [mask-image:linear-gradient(to_right,transparent,black_60%)]"
          />
        </div>
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:items-center">
          <div className="space-y-2">
            <h2 className="font-display text-3xl">Know your options</h2>
            <p className="text-muted-foreground">Damaged car? Get an instant estimate for it, three ways.</p>
            <Button asChild className="mt-3 h-10 rounded-full px-5 font-semibold">
              <Link href="/valuation">
                Get my estimate <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <ul className="grid gap-6 sm:grid-cols-3 sm:gap-0">
            {OPTIONS.map(({ label, body, Icon, accent }) => (
              <li key={label} className="space-y-2 sm:border-l sm:border-foreground/15 sm:px-6">
                <Icon className={`size-6 ${accent ? "text-primary" : "text-foreground/70"}`} strokeWidth={1.5} aria-hidden="true" />
                <p className={`font-heading text-2xl font-bold ${accent ? "text-primary" : ""}`}>{label}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative isolate overflow-hidden">
        <Image
          src={PHOTOS.kelowna.src}
          alt=""
          fill
          sizes="100vw"
          className="-z-20 object-cover object-[center_70%]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-background via-background/80 to-background" />
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-20 sm:py-24 md:flex-row md:items-center md:justify-between">
          <h2 className="font-display text-4xl sm:text-5xl">Ready to get started?</h2>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-12 rounded-full px-7 text-base font-semibold">
              <Link href="/sell">
                List a vehicle <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 rounded-full border-foreground/40 bg-transparent px-7 text-base font-semibold dark:bg-transparent"
            >
              <Link href="/search">
                Find a part <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function Hero() {
  return (
    // Pulled up under the translucent sticky header so the photo runs behind it.
    <section className="relative isolate -mt-16 overflow-hidden pt-16">
      <Image
        src={PHOTOS.hero.src}
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-30 object-cover object-[center_75%]"
      />
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-background via-background/75 to-background/20" />
      <div className="absolute inset-x-0 bottom-0 -z-20 h-40 bg-gradient-to-t from-background to-transparent" />

      <div className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:pt-24 lg:pb-28">
        <div>
          <h1 className="font-display text-[3.25rem] leading-[0.92] sm:text-7xl lg:text-[5.5rem]">
            Used parts.
            <br />
            Found nearby.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-snug text-foreground/85 sm:text-xl">
            The AI-powered marketplace for used auto parts in the Okanagan.
          </p>

          <div className="mt-9">
            <HeroTabs
              find={
                <Suspense fallback={<SearchForm variant="hero" className="border-0 bg-transparent p-0 shadow-none" />}>
                  <HeroSearchForm />
                </Suspense>
              }
              sell={<SellVinPanel />}
            />
            <Suspense fallback={null}>
              <ImpactLine />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}

async function HeroSearchForm() {
  // Per-request (reads the session); see the cacheComponents note on /listings/[id].
  await connection();
  const { cities, profileCityId } = await loadSearchCities();
  const defaultCity = resolveOriginCity(cities, null, profileCityId);

  return (
    <SearchForm
      variant="hero"
      cities={cities.map((c) => c.name)}
      selectedCity={defaultCity?.name ?? ""}
      className="border-0 bg-transparent p-0 shadow-none"
    />
  );
}

function SellVinPanel() {
  return (
    <form action="/sell" method="get" className="space-y-3">
      <label htmlFor="hero-vin" className="text-sm font-medium">
        Vehicle VIN
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="hero-vin"
          name="vin"
          placeholder="17 characters, e.g. 2HGFB2F5XFH000000"
          maxLength={17}
          autoComplete="off"
          className="h-11 font-mono uppercase placeholder:normal-case dark:bg-background/40"
        />
        <Button type="submit" size="lg" className="h-11 px-5 font-semibold">
          Decode VIN <ArrowRight aria-hidden="true" />
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        We decode the year, make, model and trim, then AI drafts every reusable part with a price.
      </p>
    </form>
  );
}


async function RecentParts() {
  await connection();
  const listings = await loadRecentListings(await createClient(), 5);
  if (listings.length === 0) {
    return <p className="text-sm text-muted-foreground">No parts listed yet. Be the first.</p>;
  }

  return (
    <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 lg:pb-0">
      {listings.map((listing) => (
        <li key={listing.id} className="w-64 shrink-0 snap-start lg:w-auto">
          <Link
            href={`/listings/${listing.id}`}
            className="flex h-full items-center gap-3 rounded-xl border border-foreground/10 bg-card/70 p-2.5 transition-colors hover:border-primary/50 hover:bg-card"
          >
            <PartIcon category={listing.categoryName} className="size-14" />
            <div className="min-w-0 text-xs leading-snug">
              <p className="truncate text-sm font-semibold">{listing.categoryName ?? listing.title}</p>
              {listing.vehicle && <p className="truncate text-muted-foreground">{listing.vehicle}</p>}
              <p className="truncate text-muted-foreground">
                {listing.cityName ?? "Okanagan"} · <span className="font-semibold text-foreground">{formatDollars(listing.priceCents)}</span>
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RecentSkeleton() {
  return (
    <div className="grid gap-3 lg:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-xl bg-card/70" />
      ))}
    </div>
  );
}

async function LocalSearchSection() {
  await connection();
  const supabase = await createClient();
  const [{ cities, profileCityId }, listings] = await Promise.all([
    loadSearchCities(),
    loadCategoryListings(supabase, LOCAL_PART),
  ]);
  if (cities.length === 0) return null;
  const defaultCity =
    resolveOriginCity(cities, null, profileCityId)?.name ?? cities.find((c) => c.name === "Kelowna")?.name ?? cities[0].name;

  return (
    <LocalSearch
      listings={listings}
      cities={cities.map(({ name, lat, lng }) => ({ name, lat, lng }))}
      defaultCity={defaultCity}
      partName={LOCAL_PART}
    />
  );
}

async function ImpactLine() {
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
  if (!hasImpact(savedKg)) return null;

  return (
    <p className="mt-5 flex items-center gap-2 text-sm text-foreground/75">
      <Leaf className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span>
        <span className="font-semibold text-primary">{formatKg(savedKg)}</span> of parts kept out of the scrapyard
        so far
        <span className="text-muted-foreground"> (estimated)</span>
      </span>
    </p>
  );
}

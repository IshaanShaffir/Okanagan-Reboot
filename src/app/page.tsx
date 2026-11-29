import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CarFront, CircleCheckBig, Leaf, MapPin, Puzzle, Recycle, ScanLine } from "lucide-react";
import { SearchForm } from "@/components/search-form";
import { HeroTabs } from "@/components/landing/hero-tabs";
import { LocalSearch } from "@/components/landing/local-search";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKg, hasImpact, toWeightKg } from "@/lib/impact/impact";
import { PHOTOS } from "@/lib/landing/photos";
import { loadCategoryListings } from "@/lib/landing/queries";
import { loadSearchCities } from "@/lib/search/cities";
import { resolveOriginCity } from "@/lib/search/search";
import { createClient } from "@/lib/supabase/server";

// The "search locally" demo: one common part, plotted across the valley.
const LOCAL_PART = "Headlight";

const CITIES = ["Kelowna", "West Kelowna", "Lake Country", "Vernon", "Penticton", "Peachland"];

const STEPS = [
  { title: "Decode the VIN", body: "Year, make, model and trim, filled in for you.", Icon: ScanLine },
  { title: "Review the AI draft", body: "Keep the parts you have. Set your prices.", Icon: CircleCheckBig },
  { title: "Get found locally", body: "Every part is listed for buyers nearby.", Icon: MapPin },
];

const OPTIONS = [
  { label: "Sell whole", body: "Quickest. One sale, as is.", Icon: CarFront, accent: false },
  { label: "Part it out", body: "Usually worth the most.", Icon: Puzzle, accent: true },
  { label: "Scrap", body: "Paid by weight. The floor.", Icon: Recycle, accent: false },
];

const HEADLINE = [["Used", "parts."], ["Found", "nearby."]];

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <Hero />
      <Ticker />

      <section className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <SectionLabel index="01" label="Sell" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <h2 className="reveal font-display text-4xl sm:text-6xl">
              One VIN.
              <br />
              <span className="text-muted-foreground">Every part listed.</span>
            </h2>
            <ol className="mt-10 border-t border-white/10">
              {STEPS.map(({ title, body, Icon }, i) => (
                <li key={title} className="reveal">
                  <div className="sweep group grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 border-b border-white/10 px-2 py-5">
                    <span className="font-mono text-xs text-muted-foreground group-hover:text-current">0{i + 1}</span>
                    <div>
                      <p className="font-medium">{title}</p>
                      <p className="text-sm text-muted-foreground group-hover:text-current/70">{body}</p>
                    </div>
                    <Icon className="size-5 text-primary group-hover:text-current" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                </li>
              ))}
            </ol>
            <Button asChild size="lg" className="group mt-8">
              <Link href="/sell">
                Start with a VIN
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <Figure photo={PHOTOS.junkyard} label="Fig. 02 — Salvage yard" className="aspect-[4/5] lg:aspect-auto" />
        </div>
      </section>

      <section className="border-y border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <SectionLabel index="02" label="Find" />
          <div className="mt-8">
            <Suspense fallback={<div className="h-80 animate-pulse bg-card" />}>
              <LocalSearchSection />
            </Suspense>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <SectionLabel index="03" label="Value" />
        <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
          <h2 className="reveal font-display text-4xl sm:text-6xl">
            Whole, parts,
            <br />
            <span className="text-muted-foreground">or scrap?</span>
          </h2>
          <Button asChild variant="outline" size="lg" className="group">
            <Link href="/valuation">
              Get my estimate
              <ArrowUpRight className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <ul className="mt-12 grid border-y border-white/10 sm:grid-cols-3">
          {OPTIONS.map(({ label, body, Icon, accent }, i) => (
            <li
              key={label}
              className={`reveal relative p-6 sm:p-8 ${i > 0 ? "border-t border-white/10 sm:border-t-0 sm:border-l" : ""}`}
            >
              {accent && <span className="animate-draw absolute inset-x-0 top-0 h-0.5 bg-primary" aria-hidden="true" />}
              <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                <span>{String.fromCharCode(65 + i)}</span>
                <Icon className={`size-5 ${accent ? "text-primary" : ""}`} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <p className={`mt-12 font-display text-3xl ${accent ? "text-primary" : ""}`}>{label}</p>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 pt-20 sm:pt-28">
          <Figure photo={PHOTOS.kelowna} label="Fig. 03 — Kelowna from Knox Mountain" className="aspect-[16/9] sm:aspect-[21/8]" />
        </div>
        <div className="mx-auto grid max-w-6xl sm:grid-cols-2">
          {[
            { href: "/sell", label: "List a vehicle", index: "→ Sell" },
            { href: "/search", label: "Find a part", index: "→ Buy" },
          ].map((link, i) => (
            <Link
              key={link.href}
              href={link.href}
              className={`sweep group flex items-end justify-between gap-4 border-white/10 px-4 py-12 sm:px-6 sm:py-16 ${
                i > 0 ? "border-t sm:border-t-0 sm:border-l" : ""
              }`}
            >
              <span>
                <span className="block font-mono text-xs tracking-[0.12em] text-muted-foreground uppercase group-hover:text-current">
                  {link.index}
                </span>
                <span className="mt-3 block font-display text-4xl sm:text-5xl">{link.label}</span>
              </span>
              <ArrowUpRight
                className="size-10 shrink-0 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1 sm:size-14"
                strokeWidth={1.25}
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionLabel({ index, label }: { index: string; label: string }) {
  return (
    <div className="flex items-center gap-4 font-mono text-xs tracking-[0.14em] uppercase">
      <span className="text-primary">{index}</span>
      <span className="text-foreground">{label}</span>
      <span className="animate-draw h-px flex-1 bg-white/15" aria-hidden="true" />
    </div>
  );
}

function Figure({
  photo,
  label,
  className,
}: {
  photo: { src: string; alt: string };
  label: string;
  className?: string;
}) {
  return (
    <figure className={`reveal relative min-h-72 overflow-hidden border border-white/10 ${className ?? ""}`}>
      <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1152px) 1152px, 100vw" className="scroll-zoom object-cover" />
      <div className="bg-noise pointer-events-none absolute inset-0" aria-hidden="true" />
      <figcaption className="absolute bottom-0 left-0 bg-background px-3 py-2 font-mono text-[11px] tracking-[0.1em] text-muted-foreground uppercase">
        {label}
      </figcaption>
    </figure>
  );
}

function Hero() {
  let word = 0;
  return (
    // Fixed height (not content height), so switching Find / Sell can never resize the photo.
    <section className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden border-b border-white/10 lg:h-[calc(100svh-4rem)] lg:max-h-[56rem] lg:min-h-[42rem]">
      <Image
        src={PHOTOS.hero.src}
        alt=""
        fill
        priority
        sizes="100vw"
        className="animate-ken-burns -z-30 object-cover object-[center_65%]"
      />
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-background via-background/70 to-background/10" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 -z-20 h-1/2 bg-gradient-to-t from-background to-transparent" aria-hidden="true" />
      <div className="bg-noise pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-6 font-mono text-[11px] tracking-[0.12em] text-foreground/60 uppercase">
        <span className="animate-fade-up">49.888° N / 119.496° W</span>
        <span className="animate-fade-up hidden [animation-delay:80ms] sm:inline">Okanagan Valley, BC</span>
      </div>

      <div className="mx-auto grid w-full max-w-6xl flex-1 content-end gap-10 px-4 pt-16 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:items-end lg:pb-16">
        <div>
          <h1 className="font-display text-[3.6rem] leading-[0.9] sm:text-8xl lg:text-[7.25rem]" aria-label="Used parts. Found nearby.">
            {HEADLINE.map((line, l) => (
              <span key={l} className="block" aria-hidden="true">
                {line.map((text) => (
                  <span
                    key={text}
                    className={`animate-blur-in inline-block pr-[0.2em] last:pr-0 ${l === 1 ? "text-primary" : ""}`}
                    style={{ animationDelay: `${150 + word++ * 90}ms` }}
                  >
                    {text}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <p className="animate-fade-up mt-6 max-w-sm text-lg text-foreground/80 [animation-delay:600ms]">
            The used auto parts marketplace for the Okanagan.
          </p>
        </div>

        <div className="animate-fade-up [animation-delay:700ms]">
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
    </section>
  );
}

function Ticker() {
  // Rendered four times so the -50% loop is seamless.
  const row = [...CITIES, ...CITIES, ...CITIES, ...CITIES];
  return (
    <div className="overflow-hidden border-b border-white/10 bg-primary py-3 text-primary-foreground" aria-label={`Serving ${CITIES.join(", ")}`}>
      <ul className="animate-marquee flex w-max" aria-hidden="true">
        {row.map((city, i) => (
          <li key={i} className="flex items-center gap-6 pr-6 font-mono text-xs font-medium tracking-[0.16em] uppercase">
            {city}
            <span className="size-1.5 bg-primary-foreground" />
          </li>
        ))}
      </ul>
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
      variant="hero"
      cities={cities.map((c) => c.name)}
      selectedCity={defaultCity?.name ?? ""}
      className="border-0 bg-transparent p-0 shadow-none"
    />
  );
}

function SellVinPanel() {
  return (
    <form action="/sell" method="get" className="flex h-full flex-col gap-3">
      <label htmlFor="hero-vin" className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
        Vehicle VIN · 17 characters
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="hero-vin"
          name="vin"
          placeholder="2HGFB2F5XFH000000"
          maxLength={17}
          autoComplete="off"
          className="h-11 font-mono tracking-wider uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case dark:bg-background/50"
        />
        <Button type="submit" size="lg" className="group h-11 px-5">
          Decode VIN
          <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">We decode it, AI drafts the parts list, you review it.</p>
    </form>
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
    <p className="mt-4 flex items-center gap-2 font-mono text-[11px] tracking-[0.08em] text-foreground/70 uppercase">
      <Leaf className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>
        <span className="font-semibold text-foreground">{formatKg(savedKg)}</span> of parts kept out of the scrapyard
        so far
        <span className="text-muted-foreground/70"> (estimated)</span>
      </span>
    </p>
  );
}

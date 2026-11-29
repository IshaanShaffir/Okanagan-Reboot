"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, MapPin } from "lucide-react";
import { byDistance, formatDollars, formatKm, spreadOverlapping } from "@/lib/landing/landing";
import type { LandingListing } from "@/lib/landing/queries";
import { PartIcon } from "@/components/landing/part-icon";
import { useIsActive } from "@/lib/use-is-active";

const LocalMap = dynamic(() => import("@/components/landing/local-map"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" />,
});

export interface LocalSearchCity {
  name: string;
  lat: number;
  lng: number;
}

export interface LocalSearchProps {
  listings: LandingListing[];
  cities: LocalSearchCity[];
  defaultCity: string;
  /** What the listings are, e.g. "Headlight": shown in the copy and the search link. */
  partName: string;
}

const RADIUS_KM = 25;
const LIST_SIZE = 3;

export function LocalSearch({ listings, cities, defaultCity, partName }: LocalSearchProps) {
  const router = useRouter();
  const active = useIsActive();
  const [cityName, setCityName] = React.useState(defaultCity);
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null);

  const city = cities.find((c) => c.name === cityName) ?? cities[0];
  const sorted = React.useMemo(() => (city ? byDistance(listings, city) : []), [listings, city]);
  if (!city) return null;

  const nearby = sorted.filter((listing) => listing.distanceKm <= RADIUS_KM);
  const shown = (nearby.length >= LIST_SIZE ? nearby : sorted).slice(0, LIST_SIZE);
  const pins = spreadOverlapping(nearby.length > 0 ? nearby : sorted.slice(0, 8)).map((listing) => ({
    id: listing.id,
    point: { lat: listing.displayLat, lng: listing.displayLng },
    label: `${listing.title} · ${formatDollars(listing.priceCents)}`,
  }));

  return (
    <div className="reveal grid gap-5 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,1.35fr)] lg:items-stretch">
      <div className="space-y-4">
        <h2 className="font-display text-4xl sm:text-5xl">
          Closer
          <br />
          <span className="text-muted-foreground">than you think.</span>
        </h2>
        <label className="relative inline-flex items-center">
          <span className="sr-only">Your city</span>
          <MapPin className="pointer-events-none absolute left-3 size-4 text-primary" aria-hidden="true" />
          <select
            value={city.name}
            onChange={(event) => setCityName(event.target.value)}
            className="h-11 cursor-pointer appearance-none border border-foreground/15 bg-card pr-9 pl-9 font-mono text-xs tracking-[0.08em] uppercase outline-none transition-colors hover:border-primary/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            {cities.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}, BC
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden="true" />
        </label>
        <p className="font-mono text-xs tracking-[0.06em] text-muted-foreground uppercase">
          <span className="text-primary">{nearby.length}</span>{" "}
          {partName.toLowerCase()} {nearby.length === 1 ? "listing" : "listings"} within {RADIUS_KM} km of {city.name}.
        </p>
      </div>

      <ul className="divide-y divide-foreground/10 overflow-hidden border border-foreground/10 bg-card">
        {shown.map((listing) => (
          <li key={listing.id}>
            <Link
              href={`/listings/${listing.id}`}
              onMouseEnter={() => setHighlightedId(listing.id)}
              onMouseLeave={() => setHighlightedId(null)}
              onFocus={() => setHighlightedId(listing.id)}
              onBlur={() => setHighlightedId(null)}
              className={`group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-foreground/[0.04] ${
                highlightedId === listing.id ? "bg-foreground/[0.04]" : ""
              }`}
            >
              <PartIcon category={listing.categoryName} className="size-11" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {listing.title}
                  {listing.vehicle && !listing.title.includes(listing.vehicle) && (
                    <span className="font-normal text-muted-foreground"> – {listing.vehicle}</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatKm(listing.distanceKm)} · {listing.cityName ?? "Okanagan"}
                </p>
              </div>
              <span className="font-mono text-sm">{formatDollars(listing.priceCents)}</span>
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing listed nearby yet.</li>
        )}
        <li>
          <Link
            href={`/search?${new URLSearchParams({ part: partName, city: city.name })}`}
            className="sweep flex items-center justify-center gap-1 px-4 py-3.5 font-mono text-[11px] tracking-[0.1em] text-primary uppercase"
          >
            Search every {partName.toLowerCase()} near {city.name}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </li>
      </ul>

      <div className="relative h-80 overflow-hidden border border-foreground/10 lg:h-auto lg:min-h-72">
        {active ? (
        <LocalMap
          origin={city}
          radiusKm={RADIUS_KM}
          pins={pins}
          highlightedId={highlightedId}
          onPinHover={setHighlightedId}
          onPinClick={(id) => router.push(`/listings/${id}`)}
        />
        ) : (
          <div className="size-full animate-pulse bg-muted" />
        )}
        
      </div>
    </div>
  );
}

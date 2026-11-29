"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { List, MapIcon } from "lucide-react";
import { ListingCard } from "@/components/listing-card";
import { Button } from "@/components/ui/button";
import type { LatLng } from "@/lib/geo/distance";
import { mapPins } from "@/lib/search/map";
import type { SearchResult } from "@/lib/search/search";
import { cn } from "@/lib/utils";
import { useIsActive } from "@/lib/use-is-active";

// Leaflet needs `window`, so the map is client-only (#29).
const ResultsMap = dynamic(() => import("@/components/results-map"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" aria-hidden="true" />,
});

export interface SearchResultsViewProps {
  results: SearchResult[];
  origin: (LatLng & { name: string }) | null;
  radiusKm: number | null;
}

/**
 * Search results as a list plus a map (#29). Side by side on desktop; a List/Map
 * toggle on phones. Hovering a card highlights its pin, and hovering a pin
 * outlines its card.
 */
export function SearchResultsView({ results, origin, radiusKm }: SearchResultsViewProps) {
  const [view, setView] = useState<"list" | "map">("list");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const active = useIsActive();
  const pins = useMemo(() => mapPins(results), [results]);
  const unmapped = results.length - pins.length;

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-lg border bg-card p-0.5 lg:hidden" role="group" aria-label="Show results as">
        {(
          [
            { value: "list", label: "List", Icon: List },
            { value: "map", label: "Map", Icon: MapIcon },
          ] as const
        ).map(({ value, label, Icon }) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={view === value ? "default" : "ghost"}
            aria-pressed={view === value}
            onClick={() => setView(value)}
          >
            <Icon aria-hidden="true" />
            {label}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <ul className={cn("grid content-start gap-4 sm:grid-cols-2", view === "map" && "hidden lg:grid")}>
          {results.map(({ listing, fitment }, i) => (
            <li
              key={listing.id}
              style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
              className={cn(
                "animate-fade-up flex rounded-xl transition-shadow",
                hoveredId === listing.id && "ring-2 ring-primary ring-offset-2 ring-offset-background"
              )}
              onMouseEnter={() => setHoveredId(listing.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(listing.id)}
              onBlur={() => setHoveredId(null)}
            >
              <ListingCard listing={listing} fitmentStatus={fitment} className="w-full" />
            </li>
          ))}
        </ul>

        <div className={cn("space-y-2", view === "list" && "hidden lg:block")}>
          <div className="h-[70dvh] overflow-hidden rounded-xl border lg:sticky lg:top-20 lg:h-[min(40rem,calc(100dvh-6rem))]">
            {active ? (
              <ResultsMap
                pins={pins}
                origin={origin}
                radiusKm={radiusKm}
                highlightedId={hoveredId}
                onPinHover={setHoveredId}
              />
            ) : (
              <div className="size-full animate-pulse bg-muted" aria-hidden="true" />
            )}
          </div>
          {unmapped > 0 && (
            <p className="text-xs text-muted-foreground">
              {unmapped} {unmapped === 1 ? "listing has" : "listings have"} no location, so{" "}
              {unmapped === 1 ? "it's" : "they're"} only in the list.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

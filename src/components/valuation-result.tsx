"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Gauge, Recycle, Wrench } from "lucide-react";
import {
  SELL_THROUGH_OPTIONS,
  type ValuationAssumptions,
} from "@/lib/valuation/assumptions";
import { computePartOut, pickRecommendation } from "@/lib/valuation/compute";
import type {
  ValuationOptionKey,
  ValuationResponse,
} from "@/lib/valuation/schema";
import { AiNoticeBanner } from "@/components/ai-notice-banner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function formatCad(cents: number): string {
  return (cents / 100).toLocaleString("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  });
}

function formatHours(hours: number): string {
  return `${hours % 1 === 0 ? hours : hours.toFixed(1)} h`;
}

const OPTION_META: Record<
  ValuationOptionKey,
  { label: string; blurb: string; icon: React.ElementType }
> = {
  whole: {
    label: "Sell it whole",
    blurb: "One sale, no work",
    icon: Gauge,
  },
  parts: {
    label: "Part it out",
    blurb: "Most money, most work",
    icon: Wrench,
  },
  scrap: {
    label: "Scrap it",
    blurb: "Fastest, lowest return",
    icon: Recycle,
  },
};

export interface ValuationResultProps {
  valuation: ValuationResponse;
}

export function ValuationResult({ valuation }: ValuationResultProps) {
  const [sellThrough, setSellThrough] = React.useState(
    valuation.options.parts.sell_through
  );

  // Re-run the same shared formula the route used, so moving the selector costs
  // nothing and can't disagree with the API.
  const parts = React.useMemo(
    () =>
      computePartOut(
        valuation.options.parts,
        valuation.options.scrap.net_cents,
        sellThrough
      ),
    [valuation.options.parts, valuation.options.scrap.net_cents, sellThrough]
  );

  const options = React.useMemo(
    () => ({ ...valuation.options, parts }),
    [valuation.options, parts]
  );

  const recommendation = pickRecommendation(options);
  const partsUnavailable = parts.parts_source === "unavailable";

  const assumptions: ValuationAssumptions = {
    labourRateCentsPerHour: valuation.assumptions.labour_rate_cents_per_hour,
    storageCentsPerMonth: valuation.assumptions.storage_cents_per_month,
  };

  const title = valuation.vehicle
    ? [
        valuation.vehicle.year,
        valuation.vehicle.make,
        valuation.vehicle.model,
        valuation.vehicle.trim,
      ]
        .filter(Boolean)
        .join(" ")
    : "This vehicle";

  const lines: { label: string; value: number; sign: "+" | "−" }[] = [
    {
      label: `Parts that sell (${parts.listing_count} listed × ${Math.round(sellThrough * 100)}%)`,
      value: parts.parts_revenue_cents,
      sign: "+",
    },
    {
      label: `Labour (${formatHours(parts.labour_hours)} × ${formatCad(
        assumptions.labourRateCentsPerHour
      )}/h)`,
      value: parts.labour_cost_cents,
      sign: "−",
    },
    {
      label: `Storage (${parts.storage_months} months × ${formatCad(
        assumptions.storageCentsPerMonth
      )}/mo)`,
      value: parts.storage_cost_cents,
      sign: "−",
    },
    { label: "Fluids, tyres and hauling", value: parts.disposal_cost_cents, sign: "−" },
    { label: "Scrapping the stripped shell", value: parts.shell_scrap_cents, sign: "+" },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-heading tracking-tight text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">
          {valuation.odometer_km.toLocaleString("en-CA")} km ·{" "}
          {valuation.damage.replace("_", " ")} damage · AI confidence:{" "}
          {valuation.confidence}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(["whole", "parts", "scrap"] as const).map((key) => {
          const option = options[key];
          const meta = OPTION_META[key];
          const isBest = recommendation === key;
          const isUnavailable = key === "parts" && partsUnavailable;

          return (
            <Card
              key={key}
              className={cn(isBest && "ring-2 ring-primary")}
            >
              <CardContent className="space-y-2">
                {/* In the card's flow, not overlapping its edge: Card sets
                    overflow-hidden, which clips anything positioned outside it. */}
                <div className="flex min-h-5.5 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <meta.icon
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                    {meta.label}
                  </div>
                  {isBest && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      <Check className="size-3" aria-hidden="true" />
                      Best return
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    "font-heading tracking-tight text-2xl font-semibold",
                    isBest ? "text-primary" : "text-foreground",
                    option.net_cents < 0 && "text-destructive"
                  )}
                >
                  {isUnavailable ? "—" : formatCad(option.net_cents)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isUnavailable ? "Parts list unavailable" : meta.blurb}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-heading text-base font-semibold">
              How parting it out adds up
            </h3>

            <div
              role="group"
              aria-label="How many of the listed parts sell"
              className="flex items-center gap-1 rounded-md border p-0.5"
            >
              {SELL_THROUGH_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSellThrough(option)}
                  aria-pressed={sellThrough === option}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs font-medium transition-colors",
                    sellThrough === option
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  )}
                >
                  {Math.round(option * 100)}% sell
                </button>
              ))}
            </div>
          </div>

          {partsUnavailable ? (
            <p className="text-sm text-muted-foreground">
              We couldn&apos;t work out a parts list for this vehicle, so there&apos;s
              nothing to break down. The other two options above still stand.
            </p>
          ) : (
            <>
              <dl className="divide-y text-sm">
                <div className="flex items-baseline justify-between gap-4 pb-2">
                  <dt className="text-muted-foreground">
                    Parts listed ({parts.listing_count})
                  </dt>
                  <dd className="tabular-nums text-muted-foreground">
                    {formatCad(parts.parts_value_cents)}
                  </dd>
                </div>
                {lines.map((line) => (
                  <div
                    key={line.label}
                    className="flex items-baseline justify-between gap-4 py-2"
                  >
                    <dt>{line.label}</dt>
                    <dd
                      className={cn(
                        "tabular-nums",
                        line.sign === "−" ? "text-destructive" : "text-foreground"
                      )}
                    >
                      {line.sign} {formatCad(line.value)}
                    </dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-4 pt-2.5 font-semibold">
                  <dt>Net from parting out</dt>
                  <dd
                    className={cn(
                      "font-heading text-lg tabular-nums",
                      parts.net_cents < 0 ? "text-destructive" : "text-primary"
                    )}
                  >
                    {formatCad(parts.net_cents)}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-muted-foreground">{parts.rationale}</p>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="space-y-1.5">
            <h3 className="text-sm font-semibold">Selling it whole</h3>
            <p className="text-sm text-muted-foreground">
              {formatCad(options.whole.revenue_cents_min)} –{" "}
              {formatCad(options.whole.revenue_cents_max)}
            </p>
            <p className="text-xs text-muted-foreground">
              {options.whole.rationale}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1.5">
            <h3 className="text-sm font-semibold">
              Scrapping it ({options.scrap.estimated_weight_kg.toLocaleString("en-CA")}{" "}
              kg)
            </h3>
            <p className="text-sm text-muted-foreground">
              {formatCad(options.scrap.revenue_cents_min)} –{" "}
              {formatCad(options.scrap.revenue_cents_max)}
            </p>
            <p className="text-xs text-muted-foreground">
              {options.scrap.rationale}
            </p>
          </CardContent>
        </Card>
      </div>

      {valuation.comparables.length > 0 && (
        <Card>
          <CardContent className="space-y-3">
            <h3 className="font-heading text-base font-semibold">
              Comparable vehicles
            </h3>
            <ul className="space-y-2 text-sm">
              {valuation.comparables.map((comparable) => (
                <li
                  key={comparable.description}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-2 last:border-0 last:pb-0"
                >
                  <span className="min-w-0 flex-1">
                    {comparable.description}
                    {comparable.note && (
                      <span className="block text-xs text-muted-foreground">
                        {comparable.note}
                      </span>
                    )}
                  </span>
                  <span className="font-medium tabular-nums">
                    ${comparable.price_cad.toLocaleString("en-CA")}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <AiNoticeBanner
        title="Illustrative estimate, not an appraisal"
        description="Resale, scrap and labour figures are AI-generated from the VIN and the condition you entered; parts value is the total of AI-suggested prices. Labour is costed at $55/h and storage at $75/month. Treat these as a starting point for your own research, not a quote."
      />

      <div className="flex justify-center">
        <Button
          asChild
          size="lg"
          variant={recommendation === "parts" ? "default" : "outline"}
        >
          <Link href={valuation.vin ? `/sell?vin=${valuation.vin}` : "/sell"}>
            List these parts on PartCycle
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

import * as React from "react";
import Link from "next/link";
import { Building2, MapPin, Sparkles, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConditionBadge, type PartCondition } from "@/components/condition-badge";
import { FitmentBadge, type FitmentStatus } from "@/components/fitment-badge";
import { cn } from "@/lib/utils";

export interface ListingCardData {
  id: string;
  title: string;
  price: number;
  condition: PartCondition | (string & {});
  imageUrl?: string | null;
  fitMake?: string | null;
  fitModel?: string | null;
  fitYearMin?: number | null;
  fitYearMax?: number | null;
  cityName?: string | null;
  distanceKm?: number | null;
  sellerName?: string | null;
  isBusiness?: boolean;
  status?: "draft" | "published" | "sold" | (string & {});
  aiSuggested?: boolean;
}

export interface ListingCardProps {
  listing: ListingCardData;
  fitmentStatus?: FitmentStatus;
  href?: string;
  actions?: React.ReactNode;
  className?: string;
}

function formatCad(price: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: price % 1 === 0 ? 0 : 2,
  }).format(price);
}

function formatFitment(listing: ListingCardData): string | null {
  const years =
    listing.fitYearMin && listing.fitYearMax
      ? listing.fitYearMin === listing.fitYearMax
        ? `${listing.fitYearMin}`
        : `${listing.fitYearMin}–${listing.fitYearMax}`
      : listing.fitYearMin
        ? `${listing.fitYearMin}+`
        : listing.fitYearMax
          ? `Up to ${listing.fitYearMax}`
          : null;

  const vehicle = [years, listing.fitMake, listing.fitModel]
    .filter(Boolean)
    .join(" ");

  return vehicle ? `Fits ${vehicle}` : null;
}

export function ListingCard({
  listing,
  fitmentStatus,
  href,
  actions,
  className,
}: ListingCardProps) {
  const targetHref = href ?? `/listings/${listing.id}`;
  const fitmentText = formatFitment(listing);

  return (
    <Card
      className={cn(
        "group flex flex-col overflow-hidden py-0 transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-foreground/10 hover:ring-foreground/15",
        className
      )}
    >
      <Link href={targetHref} className="block">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          {listing.imageUrl ? (
            <img
              src={listing.imageUrl}
              alt={listing.title}
              className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-foreground/[0.04] to-transparent text-muted-foreground">
              <Wrench className="size-7 transition-colors duration-300 group-hover:text-primary" aria-hidden="true" />
              <span className="text-xs">No part photo</span>
            </div>
          )}

          {listing.status && listing.status !== "published" && (
            <Badge
              variant="secondary"
              className="absolute top-2.5 left-2.5 capitalize shadow-xs"
            >
              {listing.status}
            </Badge>
          )}
        </div>
      </Link>

      <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <span className="font-heading text-lg font-semibold tracking-tight text-foreground tabular-nums">
              {formatCad(listing.price)}
            </span>
            <ConditionBadge condition={listing.condition} />
          </div>

          <Link
            href={targetHref}
            className="line-clamp-2 block font-heading text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-primary"
          >
            {listing.title}
          </Link>

          {fitmentText && (
            <p className="text-xs text-muted-foreground">{fitmentText}</p>
          )}

          {(fitmentStatus || listing.aiSuggested) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {fitmentStatus && <FitmentBadge status={fitmentStatus} />}
              {listing.aiSuggested && (
                <Badge
                  variant="outline"
                  className="gap-1 border-ai/30 bg-ai-muted text-[11px] font-medium text-ai"
                >
                  <Sparkles className="size-3" aria-hidden="true" />
                  AI-suggested
                </Badge>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2 border-t pt-2.5 text-xs text-muted-foreground">
          <div className="flex items-center justify-between gap-2">
            {listing.cityName ? (
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {listing.cityName}
                  {typeof listing.distanceKm === "number" &&
                    ` · ${listing.distanceKm.toFixed(1)} km`}
                </span>
              </span>
            ) : (
              <span />
            )}

            {listing.sellerName && (
              <span className="inline-flex max-w-[55%] items-center gap-1 truncate">
                {listing.isBusiness && (
                  <Building2
                    className="size-3.5 shrink-0 text-primary"
                    aria-label="Salvage yard / business"
                  />
                )}
                <span className="truncate">{listing.sellerName}</span>
              </span>
            )}
          </div>

          {actions && (
            <div className="flex items-center justify-end gap-2 pt-1">
              {actions}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
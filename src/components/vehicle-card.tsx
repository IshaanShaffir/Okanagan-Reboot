import * as React from "react";
import Link from "next/link";
import { Car, Gauge, ImagePlus, MapPin, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface VehicleCardData {
  id?: string;
  vin?: string | null;
  // Nullable because that's what a VIN decode can hand back: NHTSA occasionally
  // resolves make/model but not the model year. The title below already drops
  // whatever's missing.
  year?: number | null;
  make?: string | null;
  model?: string | null;
  trim?: string | null;
  engine?: string | null;
  transmission?: string | null;
  body?: string | null;
  odometerKm?: number | null;
  damageArea?: string | null;
  cityName?: string | null;
  photoUrl?: string | null;
}

export interface VehicleCardProps {
  vehicle: VehicleCardData;
  actions?: React.ReactNode;
  href?: string;
  compact?: boolean;
  className?: string;
  /**
   * Makes the photo area a button — an empty photo slot looks clickable, so where
   * it is (the sell flow), it should be. Left out everywhere else and the slot
   * stays inert.
   */
  onPhotoClick?: () => void;
}

export function VehicleCard({
  vehicle,
  actions,
  href,
  compact = false,
  className,
  onPhotoClick,
}: VehicleCardProps) {
  const title = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
    .filter(Boolean)
    .join(" ");

  const specs = [vehicle.engine, vehicle.transmission, vehicle.body].filter(
    Boolean
  );

  const titleNode = href ? (
    <Link
      href={href}
      className="font-heading font-semibold text-foreground transition-colors hover:text-primary"
    >
      {title}
    </Link>
  ) : (
    <span className="font-heading font-semibold text-foreground">{title}</span>
  );

  if (compact) {
    return (
      <Card className={cn("overflow-hidden py-3", className)}>
        <CardContent className="flex items-center gap-3 px-4">
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
            {vehicle.photoUrl ? (
              <img
                src={vehicle.photoUrl}
                alt={title}
                className="size-full object-cover"
              />
            ) : (
              <Car className="size-5 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{titleNode}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {vehicle.vin && (
                <span className="font-mono text-[11px] uppercase">
                  VIN {vehicle.vin}
                </span>
              )}
              {vehicle.cityName && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden="true" />
                  {vehicle.cityName}
                </span>
              )}
            </div>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("overflow-hidden py-0", className)}>
      <div className="flex flex-col sm:flex-row">
        <div className="relative aspect-[16/10] w-full shrink-0 bg-muted sm:aspect-auto sm:w-48">
          {vehicle.photoUrl ? (
            <img
              src={vehicle.photoUrl}
              alt={title}
              className="size-full object-cover"
            />
          ) : onPhotoClick ? (
            <button
              type="button"
              onClick={onPhotoClick}
              className="flex size-full min-h-32 flex-col items-center justify-center gap-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ImagePlus className="size-7" aria-hidden="true" />
              <span className="text-xs font-medium">Add photos</span>
            </button>
          ) : (
            <div className="flex size-full min-h-32 flex-col items-center justify-center gap-1 text-muted-foreground">
              <Car className="size-7" aria-hidden="true" />
              <span className="text-xs">No vehicle photo</span>
            </div>
          )}
        </div>

        <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <h3 className="text-base leading-snug sm:text-lg">
                  {titleNode}
                </h3>
                {vehicle.vin && (
                  <p className="inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-xs uppercase text-muted-foreground">
                    VIN: {vehicle.vin}
                  </p>
                )}
              </div>

              {vehicle.damageArea && (
                <Badge
                  variant="outline"
                  className="gap-1 border-ai/30 bg-ai-muted text-ai"
                >
                  <Wrench className="size-3" aria-hidden="true" />
                  Damage: {vehicle.damageArea}
                </Badge>
              )}
            </div>

            {specs.length > 0 && (
              <p className="text-xs text-muted-foreground sm:text-sm">
                {specs.join(" · ")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {typeof vehicle.odometerKm === "number" && (
                <span className="inline-flex items-center gap-1">
                  <Gauge className="size-3.5" aria-hidden="true" />
                  {vehicle.odometerKm.toLocaleString("en-CA")} km
                </span>
              )}
              {vehicle.cityName && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {vehicle.cityName}
                </span>
              )}
            </div>

            {actions && <div className="flex items-center gap-2">{actions}</div>}
          </div>
        </CardContent>
      </div>
    </Card>
  );
}
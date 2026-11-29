"use client";

import * as React from "react";
import { Camera, Loader2, Sparkles } from "lucide-react";
import {
  formatCents,
  type DashboardListing,
  type ListingStatus,
} from "@/lib/listings/dashboard";
import { ConditionBadge } from "@/components/condition-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<ListingStatus, string> = {
  published: "Published",
  draft: "Unpublished",
  sold: "Sold",
};

const STATUS_DOT: Record<ListingStatus, string> = {
  published: "bg-primary",
  draft: "bg-muted-foreground",
  sold: "bg-emerald-600 dark:bg-emerald-400",
};

export interface ListingRowProps {
  listing: DashboardListing;
  busy: boolean;
  onEdit: (listing: DashboardListing) => void;
  onStatusChange: (listingId: string, status: ListingStatus) => void;
}

export function ListingRow({
  listing,
  busy,
  onEdit,
  onStatusChange,
}: ListingRowProps) {
  // Unpublishing without a way back would be a trap, so every status has an exit.
  const statusActions: { label: string; status: ListingStatus }[] =
    listing.status === "published"
      ? [
          { label: "Mark sold", status: "sold" },
          { label: "Unpublish", status: "draft" },
        ]
      : listing.status === "draft"
        ? [{ label: "Publish", status: "published" }]
        : [{ label: "Relist", status: "published" }];

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm transition-opacity",
        listing.status !== "published" && "bg-muted/30",
        busy && "opacity-60"
      )}
    >
      {/* The part photo, or an empty slot that opens the editor to add one. */}
      <button
        type="button"
        onClick={() => onEdit(listing)}
        disabled={busy}
        className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-foreground/20 bg-muted/60 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        aria-label={listing.imageUrl ? `Change photo of ${listing.title}` : `Add a photo of ${listing.title}`}
        title={listing.imageUrl ? "Change photo" : "Add photo"}
      >
        {listing.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- user uploads from Supabase storage
          <img src={listing.imageUrl} alt="" className="size-full object-cover" />
        ) : (
          <Camera className="size-4" aria-hidden="true" />
        )}
      </button>

      {/* Phones: the title gets its own line (and may wrap); the rest sits below it. */}
      <div className="min-w-0 flex-1 sm:basis-0">
        <div className="flex items-center gap-1.5">
          <span className="line-clamp-2 font-medium sm:line-clamp-none sm:truncate">{listing.title}</span>
          {listing.aiSuggested && (
            <Sparkles
              className="size-3.5 shrink-0 text-ai"
              aria-label="AI suggested"
            />
          )}
        </div>
        {listing.description && (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {listing.description}
          </p>
        )}
      </div>

      <span className="shrink-0 font-medium tabular-nums sm:w-20 sm:text-right">
        {formatCents(listing.priceCents)}
      </span>

      <ConditionBadge condition={listing.condition} className="shrink-0" />

      <span className="inline-flex w-28 shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        <span
          className={cn("size-2 rounded-full", STATUS_DOT[listing.status])}
          aria-hidden="true"
        />
        {STATUS_LABEL[listing.status]}
      </span>

      <div className="flex shrink-0 items-center gap-1">
        {busy && (
          <Loader2
            className="size-4 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onEdit(listing)}
          disabled={busy}
        >
          Edit
        </Button>
        {statusActions.map((action) => (
          <Button
            key={action.status + action.label}
            variant="ghost"
            size="sm"
            onClick={() => onStatusChange(listing.id, action.status)}
            disabled={busy}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

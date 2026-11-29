"use client";

import * as React from "react";
import { Loader2, Sparkles } from "lucide-react";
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
      {/* Phones: the title gets its own line (and may wrap); the rest sits below it. */}
      <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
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

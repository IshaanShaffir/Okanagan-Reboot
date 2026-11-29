"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Leaf, Plus } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  formatCents,
  summariseListings,
  type DashboardListing,
  type ListingStatus,
  type VehicleWithListings,
} from "@/lib/listings/dashboard";
import { formatKg, hasImpact, summarizeImpact } from "@/lib/impact/impact";
import { EditListingDialog, type ListingEdits } from "@/components/edit-listing-dialog";
import { ListingRow } from "@/components/listing-row";
import { VehicleCard } from "@/components/vehicle-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface SellerDashboardProps {
  /** The signed-in seller; part photos are stored under their folder. */
  sellerId: string;
  groups: VehicleWithListings[];
}

export function SellerDashboard({ sellerId, groups: initialGroups }: SellerDashboardProps) {
  const [groups, setGroups] = React.useState(initialGroups);
  const [busyIds, setBusyIds] = React.useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = React.useState<DashboardListing | null>(null);

  function findListing(listingId: string): DashboardListing | null {
    for (const group of groups) {
      const found = group.listings.find((listing) => listing.id === listingId);
      if (found) return found;
    }
    return null;
  }

  /** Apply a change locally and recompute that vehicle's summary with it. */
  function patchListing(listingId: string, patch: Partial<DashboardListing>) {
    setGroups((previous) =>
      previous.map((group) => {
        if (!group.listings.some((listing) => listing.id === listingId)) {
          return group;
        }
        const listings = group.listings.map((listing) =>
          listing.id === listingId ? { ...listing, ...patch } : listing
        );
        return { ...group, listings, summary: summariseListings(listings) };
      })
    );
  }

  function setBusy(listingId: string, busy: boolean) {
    setBusyIds((previous) => {
      const next = new Set(previous);
      if (busy) next.add(listingId);
      else next.delete(listingId);
      return next;
    });
  }

  async function handleStatusChange(listingId: string, status: ListingStatus) {
    const previous = findListing(listingId);
    if (!previous || busyIds.has(listingId)) return;

    setBusy(listingId, true);
    patchListing(listingId, { status });

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("listings")
        .update({ status })
        .eq("id", listingId);

      if (error) {
        console.error("Failed to change listing status", error);
        patchListing(listingId, { status: previous.status });
        toast.error("Couldn't update that listing, try again in a moment.");
        return;
      }

      toast.success(
        status === "sold"
          ? "Marked as sold."
          : status === "draft"
            ? "Listing unpublished."
            : "Listing published."
      );
    } catch (thrown) {
      console.error("Failed to change listing status", thrown);
      patchListing(listingId, { status: previous.status });
      toast.error("Couldn't update that listing, try again in a moment.");
    } finally {
      setBusy(listingId, false);
    }
  }

  async function handleSave(listingId: string, edits: ListingEdits) {
    const previous = findListing(listingId);
    if (!previous) return false;

    setBusy(listingId, true);
    patchListing(listingId, edits);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("listings")
        .update({
          price_cents: edits.priceCents,
          condition: edits.condition,
          description: edits.description,
        })
        .eq("id", listingId);

      if (error) {
        console.error("Failed to save listing", error);
        patchListing(listingId, {
          priceCents: previous.priceCents,
          condition: previous.condition,
          description: previous.description,
        });
        return false;
      }

      toast.success("Listing updated.");
      return true;
    } catch (thrown) {
      console.error("Failed to save listing", thrown);
      patchListing(listingId, {
        priceCents: previous.priceCents,
        condition: previous.condition,
        description: previous.description,
      });
      return false;
    } finally {
      setBusy(listingId, false);
    }
  }

  const allListings = groups.flatMap((group) => group.listings);
  const overall = summariseListings(allListings);
  const impact = summarizeImpact(allListings);
  const showSaved = hasImpact(impact.savedKg);
  const showListed = hasImpact(impact.listedKg);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div>
            <p className="text-sm text-muted-foreground">Vehicles</p>
            <p className="font-heading tracking-tight text-2xl font-semibold">{groups.length}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Live listings</p>
            <p className="font-heading tracking-tight text-2xl font-semibold">{overall.published}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Sold</p>
            <p className="font-heading tracking-tight text-2xl font-semibold">{overall.sold}</p>
          </div>
          <div className="ms-auto text-right">
            <p className="text-sm text-muted-foreground">Value listed</p>
            <p className="font-heading tracking-tight text-2xl font-semibold text-primary">
              {formatCents(overall.publishedValueCents)}
            </p>
          </div>
        </CardContent>
      </Card>

      {(showSaved || showListed) && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3">
            <Leaf className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-0.5">
              {showSaved ? (
                <p className="font-heading text-lg font-semibold">
                  <span className="text-primary">{formatKg(impact.savedKg)}</span> kept out of the
                  scrapyard
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}· {impact.soldCount} {impact.soldCount === 1 ? "part" : "parts"} sold
                  </span>
                </p>
              ) : (
                <p className="font-heading text-lg font-semibold">
                  Every part you sell stays out of the scrapyard
                </p>
              )}
              {showListed && (
                <p className="text-sm text-muted-foreground">
                  {formatKg(impact.listedKg)} {showSaved ? "more " : ""}listed for reuse. Estimated
                  from typical part weights.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {groups.map(({ vehicle, listings, summary }) => (
        <section key={vehicle.id} className="space-y-3">
          <VehicleCard compact vehicle={vehicle} />

          <Card className="overflow-hidden py-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
              <span>
                {summary.total === 0
                  ? "No parts listed yet"
                  : `${summary.total} ${summary.total === 1 ? "listing" : "listings"} · ${summary.published} live · ${summary.sold} sold${summary.draft > 0 ? ` · ${summary.draft} unpublished` : ""}`}
              </span>
              {summary.published > 0 && (
                <span className="font-medium text-foreground">
                  {formatCents(summary.publishedValueCents)} listed
                </span>
              )}
            </div>

            {listings.length === 0 ? (
              <div className="flex flex-wrap items-center gap-3 px-4 py-5">
                <p className="text-sm text-muted-foreground">
                  Nothing listed for this vehicle yet.
                </p>
                <Button asChild size="sm" variant="outline" className="ms-auto">
                  <Link href={`/sell/review?vehicle=${vehicle.id}`}>
                    <Plus className="size-4" aria-hidden="true" />
                    List its parts
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y">
                {listings.map((listing) => (
                  <ListingRow
                    key={listing.id}
                    listing={listing}
                    busy={busyIds.has(listing.id)}
                    onEdit={setEditing}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>
            )}
          </Card>
        </section>
      ))}

      <div className="flex justify-center border-t pt-6">
        <Button asChild variant="outline">
          <Link href="/sell">
            Add another vehicle
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <EditListingDialog
        listing={editing}
        sellerId={sellerId}
        onClose={() => setEditing(null)}
        onSave={handleSave}
        onPhotoChange={(listingId, imageUrl) => {
          patchListing(listingId, { imageUrl });
          setEditing((current) => (current?.id === listingId ? { ...current, imageUrl } : current));
          toast.success(imageUrl ? "Photo saved." : "Photo removed.");
        }}
      />
    </div>
  );
}

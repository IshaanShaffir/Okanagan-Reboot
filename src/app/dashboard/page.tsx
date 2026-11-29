import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  groupListingsByVehicle,
  type DashboardListing,
  type DashboardVehicle,
} from "@/lib/listings/dashboard";
import { toWeightKg } from "@/lib/impact/impact";
import { SellerDashboard } from "@/components/seller-dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Your garage · PartCycle",
};

async function DashboardContent() {
  await connection();
  const user = await getSessionUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const supabase = await createClient();

  // RLS already scopes both tables to the owner; the seller_id filters are here so
  // the intent is readable, not as the security boundary.
  const [{ data: vehicles, error: vehiclesError }, { data: listings, error: listingsError }, { data: cities }] =
    await Promise.all([
      supabase
        .from("vehicles")
        .select("id, vin, year, make, model, trim, odometer_km, photo_urls, city_id")
        .eq("seller_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("listings")
        .select("id, vehicle_id, title, description, price_cents, condition, status, ai_suggested, image_url, category:part_categories(avg_weight_kg)")
        .eq("seller_id", user.id)
        .order("title"),
      supabase.from("cities").select("id, name"),
    ]);

  if (vehiclesError || listingsError) {
    console.error("Failed to load the dashboard", vehiclesError ?? listingsError);
    return (
      <Card className="border-destructive/30 bg-destructive/10">
        <CardContent className="text-sm text-destructive">
          Couldn&apos;t load your vehicles and listings. Please refresh to try again.
        </CardContent>
      </Card>
    );
  }

  if (!vehicles || vehicles.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 py-10 text-center">
          <p className="font-heading text-lg font-semibold">No vehicles yet</p>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            Add a vehicle by its VIN and we&apos;ll decode it for you — then you can
            list its parts.
          </p>
          <Button asChild>
            <Link href="/sell">Sell a vehicle</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const cityNames = new Map((cities ?? []).map((city) => [city.id, city.name]));

  const dashboardVehicles: DashboardVehicle[] = vehicles.map((vehicle) => ({
    id: vehicle.id,
    vin: vehicle.vin,
    year: vehicle.year,
    make: vehicle.make,
    model: vehicle.model,
    trim: vehicle.trim,
    odometerKm: vehicle.odometer_km,
    cityName: vehicle.city_id ? cityNames.get(vehicle.city_id) ?? null : null,
    photoUrl: vehicle.photo_urls?.[0] ?? null,
  }));

  const dashboardListings: DashboardListing[] = (listings ?? []).map((listing) => ({
    id: listing.id,
    vehicleId: listing.vehicle_id,
    title: listing.title,
    description: listing.description,
    priceCents: listing.price_cents,
    condition: listing.condition,
    status: listing.status,
    aiSuggested: listing.ai_suggested,
    imageUrl: listing.image_url,
    // A to-one embed, but supabase-js can't tell without generated DB types and types it as an array.
    weightKg: toWeightKg(
      (listing.category as unknown as { avg_weight_kg: number | string | null } | null)?.avg_weight_kg
    ),
  }));

  return (
    <SellerDashboard
      sellerId={user.id}
      groups={groupListingsByVehicle(dashboardVehicles, dashboardListings)}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:py-14">
      <PageHeader
        eyebrow="Dashboard"
        title="Your garage"
        description={<>Everything you&apos;ve listed, grouped by vehicle. Edit a price, mark a part sold, or take one off the market.</>}
        actions={
          <Button asChild>
            <Link href="/sell">Add a vehicle</Link>
          </Button>
        }
      />

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

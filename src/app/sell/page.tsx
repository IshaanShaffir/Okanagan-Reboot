import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SellVinForm } from "@/components/sell-vin-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const metadata = {
  title: "Sell a vehicle · PartCycle",
};

// Reading cities goes through the cookie-based client, so it has to stream in
// behind Suspense or the page can't prerender (same pattern as the site header).
async function VinFormWithCities({
  searchParams,
}: {
  searchParams: Promise<{ vin?: string }>;
}) {
  // Per-request (reads the session); see the cacheComponents note on /listings/[id].
  await connection();
  // searchParams is awaited in here rather than in the page: it's a dynamic read,
  // and above the Suspense boundary it stops the route prerendering at all.
  const { vin } = await searchParams;
  const supabase = await createClient();
  const { data: cities, error } = await supabase
    .from("cities")
    .select("id, name")
    .order("name");

  if (error) {
    console.error("Failed to load cities", error);
  }

  return <SellVinForm cities={cities ?? []} initialVin={vin} />;
}

function VinFormSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="h-4 w-64 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent>
        <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
      </CardContent>
    </Card>
  );
}

export default function SellPage({
  searchParams,
}: {
  searchParams: Promise<{ vin?: string }>;
}) {
  // /sell is behind the auth proxy (src/proxy.ts), so there's always a user here.
  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:py-14">
      <div className="mb-8 space-y-2">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">
          Sell a vehicle
        </h1>
        <p className="text-muted-foreground">
          Start with the VIN — we decode the year, make, model and drivetrain for
          you, so there&apos;s nothing to type in by hand.
        </p>
      </div>

      <Suspense fallback={<VinFormSkeleton />}>
        <VinFormWithCities searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

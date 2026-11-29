import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PartsReviewLoader } from "@/components/parts-review-loader";
import { PartsReviewSkeleton } from "@/components/parts-review-skeleton";

interface SellReviewPageProps {
    searchParams: Promise<{
        vehicle?: string;
    }>;
}

async function ReviewContent({
    searchParams,
}: SellReviewPageProps) {
    // Per-request page; the Supabase client reads the clock, which cacheComponents
    // only allows once the render is marked dynamic.
    await connection();
    const { vehicle: vehicleId } = await searchParams;

    if (!vehicleId || !z.uuid().safeParse(vehicleId).success) {
        redirect("/sell");
    }

    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: vehicle, error } = await supabase
        .from("vehicles")
        .select("id, vin")
        .eq("id", vehicleId)
        .eq("seller_id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Failed to load vehicle", error);

        return (
            <div className="mx-auto w-full max-w-xl px-4 py-16 text-center">
                <p role="alert" className="text-destructive">
                    Couldn&apos;t load your vehicle. Refresh the page to try again.
                </p>
            </div>
        );
    }

    if (!vehicle) {
        notFound();
    }

    return (
        <PartsReviewLoader
            vehicleId={vehicle.id}
            vin={vehicle.vin}
        />
    );
}

export default function SellReviewPage({
    searchParams,
}: SellReviewPageProps) {
    return (
        <Suspense
            fallback={<PartsReviewSkeleton waiting={false} />}
        >
            <ReviewContent searchParams={searchParams} />
        </Suspense>
    );
}
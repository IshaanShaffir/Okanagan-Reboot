import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PartsReviewLoader } from "@/components/parts-review-loader";

interface SellReviewPageProps {
    searchParams: Promise<{
        vehicle?: string;
    }>;
}

async function ReviewContent({
    searchParams,
}: SellReviewPageProps) {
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
            <div className="mx-auto max-w-xl px-4 py-16 text-center">
                <p role="alert" className="text-destructive">
                    Unable to load your vehicle. Please try again.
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
            fallback={
                <div className="py-16 text-center">
                    Loading your vehicle...
                </div>
            }
        >
            <ReviewContent searchParams={searchParams} />
        </Suspense>
    );
}
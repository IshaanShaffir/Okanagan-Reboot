import type { PublishPart } from "./schema";
import type { PublishListingsRequest } from "./schema";
import type { createClient } from "@/lib/supabase/server";

export function getListingCoordinates(
    lat: number,
    lng: number,
    isBusiness: boolean
) {
    if (isBusiness) {
        return { lat, lng };
    }

    const offset = 0.005;

    return {
        lat: lat + (Math.random() * 2 - 1) * offset,
        lng: lng + (Math.random() * 2 - 1) * offset,
    };
}

export function getCategoryNames(parts: PublishPart[]) {
    return [...new Set(parts.map((part) => part.category))];
}

export function prepareListingRows(
    parts: PublishPart[],
    vehicle: {
        id: string;
        make: string | null;
        model: string | null;
        city_id: string;
    },
    sellerId: string,
    categoryIds: Map<string, string>,
    coordinates: { lat: number; lng: number }
) {
    return parts.map((part) => {
        const categoryId = categoryIds.get(part.category);

        if (!categoryId) {
            throw new Error(`Category not found: ${part.category}`);
        }

        return {
            vehicle_id: vehicle.id,
            seller_id: sellerId,
            category_id: categoryId,
            title: part.title,
            condition: part.condition,
            price_cents: part.priceCents,
            fit_make: vehicle.make,
            fit_model: vehicle.model,
            fit_year_min: part.fitYearMin,
            fit_year_max: part.fitYearMax,
            city_id: vehicle.city_id,
            lat: coordinates.lat,
            lng: coordinates.lng,
            status: "published" as const,
            ai_suggested: part.aiSuggested,
        };
    });
}

export async function publishListings(
    data: PublishListingsRequest,
    sellerId: string,
    supabase: Awaited<ReturnType<typeof createClient>>
) {
    const { data: vehicle, error: vehicleError } = await supabase
        .from("vehicles")
        .select("id, seller_id, make, model, city_id")
        .eq("id", data.vehicleId)
        .eq("seller_id", sellerId)
        .maybeSingle();

    if (vehicleError) {
        throw new Error("Failed to retrieve vehicle");
    }

    if (!vehicle) {
        throw new Error("Vehicle not found");
    }

    if (!vehicle.city_id) {
        throw new Error("Vehicle must have a city before publishing");
    }

        const { data: city, error: cityError } = await supabase
        .from("cities")
        .select("lat, lng")
        .eq("id", vehicle.city_id)
        .single();

    if (cityError || !city) {
        throw new Error("Failed to retrieve vehicle city");
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("is_business")
        .eq("id", sellerId)
        .single();

    if (profileError || !profile) {
        throw new Error("Failed to retrieve seller profile");
    }

    const { data: categories, error: categoryError } = await supabase
        .from("part_categories")
        .select("id, name")
        .in("name", getCategoryNames(data.parts));

    if (categoryError || !categories) {
        throw new Error("Failed to retrieve part categories");
    }

    const categoryIds = new Map<string, string>(
        categories.map((category) => [category.name, category.id])
    );

    const coordinates = getListingCoordinates(
        city.lat,
        city.lng,
        profile.is_business
    );

        const rows = prepareListingRows(
        data.parts,
        vehicle,
        sellerId,
        categoryIds,
        coordinates
    );

    const { data: listings, error: insertError } = await supabase
        .from("listings")
        .insert(rows)
        .select("id, title");

    if (insertError || !listings) {
        throw new Error("Failed to publish listings");
    }

    return {
        publishedCount: listings.length,
        listings,
    };
}
import { createClient } from "@/lib/supabase/server";
import { PublishListingsSchema } from "@/lib/listings/schema";
import { publishListings } from "@/lib/listings/publish";

export async function POST(request: Request) {
    try {
        const supabase = await createClient();

        const { data: { user }, error: authError } =
            await supabase.auth.getUser();

        if (authError || !user) {
            return Response.json(
                { error: "You must be signed in to publish listings" },
                { status: 401 }
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return Response.json(
                { error: "Invalid JSON request" },
                { status: 400 }
            );
        }

        const result = PublishListingsSchema.safeParse(body);

        if (!result.success) {
            return Response.json(
                {
                    error: "Invalid publishing request",
                    details: result.error.flatten(),
                },
                { status: 400 }
            );
        }

        const published = await publishListings(
            result.data,
            user.id,
            supabase
        );

        return Response.json(published, { status: 201 });

    } catch (error) {
        console.error("Failed to publish listings:", error);

        return Response.json(
            { error: "Failed to publish listings" },
            { status: 500 }
        );
    }
}
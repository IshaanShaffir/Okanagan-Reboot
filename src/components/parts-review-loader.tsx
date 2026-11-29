"use client";

import { useEffect, useState } from "react";
import { PartsReview } from "@/components/parts-review";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import {
    AiPartsResponseSchema,
    type AiPartsResponse,
} from "@/lib/parts/schema";

interface PartsReviewLoaderProps {
    vehicleId: string;
    vin: string;
}

export function PartsReviewLoader({
    vehicleId,
    vin,
}: PartsReviewLoaderProps) {
    const [data, setData] = useState<AiPartsResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadParts() {
            setLoading(true);
            setError(null);
            setData(null);

            try {
                const response = await fetch("/api/ai/generate-parts", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ vin }),
                    signal: controller.signal,
                });

                const body = await response.json();

                if (!response.ok) {
                    throw new Error(
                        body.error || "Failed to generate parts"
                    );
                }

                const result = AiPartsResponseSchema.parse(body);

                if (!controller.signal.aborted) {
                    setData(result);
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setError(
                        error instanceof Error
                            ? error.message
                            : "Failed to generate parts"
                    );
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void loadParts();

        return () => controller.abort();
    }, [vin, attempt]);

    if (loading) {
        return (
            <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
                <Loader2 className="size-8 animate-spin text-primary" />
                <h1 className="text-xl font-bold">
                    Generating suggested parts
                </h1>
                <p className="text-muted-foreground">
                    AI is preparing a suggested parts inventory for
                    your vehicle. This may take a moment.
                </p>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
                <h1 className="text-xl font-bold">
                    Unable to generate parts
                </h1>
                <p role="alert" className="text-destructive">
                    {error || "No parts were returned."}
                </p>
                <Button onClick={() => setAttempt((previous) => previous + 1)}>
                    Try again
                </Button>
            </div>
        );
    }

    return <PartsReview key={vehicleId} data={data} vehicleId={vehicleId} />;
}
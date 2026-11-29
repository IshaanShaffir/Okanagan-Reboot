"use client";

import { useEffect, useState } from "react";
import { PartsReview } from "@/components/parts-review";
import { PartsReviewSkeleton } from "@/components/parts-review-skeleton";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RotateCcw } from "lucide-react";
import {
    AiPartsResponseSchema,
    type AiPartsResponse,
} from "@/lib/parts/schema";
import {
    describeGenerateFailure,
    readJsonBody,
} from "@/lib/parts/generate-errors";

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
                let response: Response;
                try {
                    response = await fetch("/api/ai/generate-parts", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ vin }),
                        signal: controller.signal,
                    });
                } catch {
                    if (!controller.signal.aborted) {
                        setError(describeGenerateFailure({ kind: "network" }));
                    }
                    return;
                }

                // Not response.json(): a crash or platform timeout returns HTML,
                // which would surface as a raw "Unexpected token <" SyntaxError.
                const body = await readJsonBody(response);
                if (controller.signal.aborted) return;

                if (!response.ok) {
                    setError(
                        describeGenerateFailure({
                            kind: "http",
                            status: response.status,
                            body,
                        })
                    );
                    return;
                }

                const result = AiPartsResponseSchema.safeParse(body);

                if (!result.success) {
                    console.error("Unexpected parts response", result.error);
                    setError(
                        describeGenerateFailure({ kind: "invalid_response" })
                    );
                    return;
                }

                setData(result.data);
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
        return <PartsReviewSkeleton />;
    }

    if (error || !data) {
        return (
            <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <AlertTriangle className="size-6" aria-hidden="true" />
                </div>
                <h1 className="font-heading tracking-tight text-xl font-semibold">
                    Couldn&apos;t generate parts
                </h1>
                <p role="alert" className="text-muted-foreground">
                    {error || "No parts were returned."}
                </p>
                <Button onClick={() => setAttempt((previous) => previous + 1)}>
                    <RotateCcw aria-hidden="true" />
                    Try again
                </Button>
            </div>
        );
    }

    return <PartsReview key={vehicleId} data={data} vehicleId={vehicleId} />;
}

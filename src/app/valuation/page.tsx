import { Suspense } from "react";
import { ValuationExplorer } from "@/components/valuation-explorer";

export const metadata = {
  title: "Valuation · PartCycle",
};

export default function ValuationPage() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
      <div className="mb-8 space-y-2">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">
          Whole, parts, or scrap?
        </h1>
        <p className="text-muted-foreground">
          Three ways to get rid of a vehicle, with the arithmetic shown — including
          how much changes if only half the parts sell.
        </p>
      </div>

      {/* The explorer reads ?vin= / ?odometer= / ?damage=, so it needs a boundary. */}
      <Suspense fallback={null}>
        <ValuationExplorer />
      </Suspense>
    </div>
  );
}

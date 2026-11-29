import { Suspense } from "react";
import { ValuationExplorer } from "@/components/valuation-explorer";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Valuation · PartCycle",
};

export default function ValuationPage() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
      <PageHeader
        eyebrow="Valuation"
        title="Whole, parts, or scrap?"
        description="Three ways to get rid of a vehicle, with the arithmetic shown, including how much changes if only half the parts sell."
      />

      {/* The explorer reads ?vin= / ?odometer= / ?damage=, so it needs a boundary. */}
      <Suspense fallback={null}>
        <ValuationExplorer />
      </Suspense>
    </div>
  );
}

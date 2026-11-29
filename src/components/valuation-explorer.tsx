"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Calculator, Loader2 } from "lucide-react";
import { validateVinInput } from "@/lib/vin/sell-vehicle";
import { parseOdometerKm } from "@/lib/vin/sell-vehicle";
import {
  DamageLevelSchema,
  type DamageLevel,
  type ValuationResponse,
} from "@/lib/valuation/schema";
import { ValuationResult } from "@/components/valuation-result";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DAMAGE_LABELS: Record<DamageLevel, string> = {
  none: "No damage",
  light: "Light — scuffs or dents",
  moderate: "Moderate — a panel needs replacing",
  heavy: "Heavy — structural, not road-worthy",
  non_runner: "Doesn't run",
};

export function ValuationExplorer() {
  const searchParams = useSearchParams();

  // Prefillable by link, so the garage or a listing can hand a vehicle over.
  const [vin, setVin] = React.useState(
    () => searchParams.get("vin")?.toUpperCase() ?? ""
  );
  const [odometer, setOdometer] = React.useState(
    () => searchParams.get("odometer") ?? ""
  );
  const [damage, setDamage] = React.useState<DamageLevel>(() => {
    const parsed = DamageLevelSchema.safeParse(searchParams.get("damage"));
    return parsed.success ? parsed.data : "none";
  });
  const [notes, setNotes] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [valuation, setValuation] = React.useState<ValuationResponse | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validatedVin = validateVinInput(vin);
    if (!validatedVin.ok) {
      setError(validatedVin.error);
      return;
    }
    const odometerKm = parseOdometerKm(odometer);
    if (!odometerKm.ok) {
      setError(odometerKm.error);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/valuation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vin: validatedVin.value,
          odometer_km: odometerKm.value,
          damage,
          damage_notes: notes.trim() === "" ? null : notes.trim(),
        }),
      });
      const body = await response.json();

      if (!response.ok) {
        setError(body?.error ?? "Couldn't value this vehicle.");
        return;
      }

      setValuation(body as ValuationResponse);
    } catch {
      setError("Couldn't reach the server, try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-base">Value a vehicle</CardTitle>
          <CardDescription>
            We decode the VIN, total up what its parts are worth, and compare that
            against selling it whole or scrapping it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="valuation-vin" className="text-sm font-medium">
                  VIN
                </label>
                <Input
                  id="valuation-vin"
                  value={vin}
                  onChange={(event) => {
                    setVin(event.target.value.toUpperCase());
                    setError(null);
                  }}
                  placeholder="17-character VIN"
                  maxLength={17}
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={loading}
                  className="font-mono uppercase tracking-wide"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="valuation-odometer" className="text-sm font-medium">
                  Odometer (km)
                </label>
                <Input
                  id="valuation-odometer"
                  inputMode="numeric"
                  placeholder="198000"
                  value={odometer}
                  onChange={(event) => {
                    setOdometer(event.target.value);
                    setError(null);
                  }}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="valuation-damage" className="text-sm font-medium">
                Condition
              </label>
              <Select
                value={damage}
                onValueChange={(value) => setDamage(value as DamageLevel)}
                disabled={loading}
              >
                <SelectTrigger id="valuation-damage" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DamageLevelSchema.options.map((level) => (
                    <SelectItem key={level} value={level}>
                      {DAMAGE_LABELS[level]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="valuation-notes" className="text-sm font-medium">
                Anything else about its condition{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Textarea
                id="valuation-notes"
                rows={2}
                placeholder="Rear quarter panel caved in, runs but overheats."
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={loading}
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading}>
              {loading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Calculator className="size-4" aria-hidden="true" />
              )}
              {loading ? "Working it out…" : "Compare the options"}
            </Button>

            {loading && (
              <p className="text-xs text-muted-foreground">
                Takes up to half a minute the first time for a given vehicle and
                condition; after that it&apos;s instant.
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      {valuation && <ValuationResult valuation={valuation} />}
    </div>
  );
}

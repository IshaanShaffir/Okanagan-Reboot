"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { DecodedVehicle } from "@/lib/vin/schema";
import { parseOdometerKm, validateVinInput } from "@/lib/vin/sell-vehicle";
import { VehicleCard } from "@/components/vehicle-card";
import {
  VehiclePhotoUpload,
  type VehiclePhotoUploadHandle,
} from "@/components/vehicle-photo-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export interface SellVinFormCity {
  id: string;
  name: string;
}

export interface SellVinFormProps {
  cities: SellVinFormCity[];
  /** Carried over from a link, e.g. the valuation page's "list these parts" CTA. */
  initialVin?: string;
}

export function SellVinForm({ cities, initialVin = "" }: SellVinFormProps) {
  const [vin, setVin] = React.useState(initialVin.toUpperCase());
  const [vehicle, setVehicle] = React.useState<DecodedVehicle | null>(null);
  const [decoding, setDecoding] = React.useState(false);
  const [decodeError, setDecodeError] = React.useState<string | null>(null);

  const [odometer, setOdometer] = React.useState("");
  const [cityId, setCityId] = React.useState("");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [savedVehicleId, setSavedVehicleId] = React.useState<string | null>(null);
  const [sellerId, setSellerId] = React.useState<string | null>(null);
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [justSaved, setJustSaved] = React.useState(false);
  const uploadRef = React.useRef<VehiclePhotoUploadHandle>(null);

  /**
   * If this VIN is already in the seller's garage, load that vehicle's details and
   * photos straight after the decode. Without this, coming back to a vehicle you
   * already added looks like an empty form until you save it a second time.
   */
  async function prefillFromGarage(decodedVin: string) {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: existing, error } = await supabase
        .from("vehicles")
        .select("id, photo_urls, odometer_km, city_id")
        .eq("seller_id", user.id)
        .eq("vin", decodedVin)
        .limit(1)
        .maybeSingle();

      if (error || !existing) return;

      setSavedVehicleId(existing.id);
      setSellerId(user.id);
      setPhotoUrls(existing.photo_urls ?? []);
      if (existing.odometer_km !== null) setOdometer(String(existing.odometer_km));
      if (existing.city_id) setCityId(existing.city_id);
    } catch (thrown) {
      // A failed prefill is cosmetic — the decode still stands and saving still
      // works, it just won't show what's already stored.
      console.error("Couldn't load this vehicle from your garage", thrown);
    }
  }

  async function handleDecode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validated = validateVinInput(vin);
    if (!validated.ok) {
      setDecodeError(validated.error);
      return;
    }

    setDecoding(true);
    setDecodeError(null);
    setVehicle(null);
    setSavedVehicleId(null);
    setSellerId(null);
    setPhotoUrls([]);
    setJustSaved(false);
    setSaveError(null);

    try {
      const response = await fetch("/api/vin/decode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vin: validated.value }),
      });
      const body = await response.json();

      if (!response.ok) {
        setDecodeError(body?.error ?? "Couldn't decode this VIN.");
        return;
      }

      setVehicle(body as DecodedVehicle);
      await prefillFromGarage(validated.value);
    } catch {
      setDecodeError("Couldn't reach the VIN decoder, try again in a moment.");
    } finally {
      setDecoding(false);
    }
  }

  async function handleSave() {
    if (!vehicle) return;

    const odometerKm = parseOdometerKm(odometer);
    if (!odometerKm.ok) {
      setSaveError(odometerKm.error);
      return;
    }
    if (!cityId) {
      setSaveError("Pick the city the vehicle is in");
      return;
    }

    setSaveError(null);
    setSaving(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        // /sell is behind the auth proxy, so this only happens if the session
        // expired while the form was open.
        setSaveError("Your session expired — log in again to save this vehicle.");
        return;
      }

      const row = {
        seller_id: user.id,
        vin: vehicle.vin,
        year: vehicle.year,
        make: vehicle.make,
        model: vehicle.model,
        trim: vehicle.trim,
        engine: vehicle.engine,
        transmission: vehicle.transmission,
        body: vehicle.body,
        odometer_km: odometerKm.value,
        city_id: cityId,
      };

      // Re-entering a VIN you already added updates that vehicle instead of
      // piling up duplicate rows (there's no unique constraint on seller+VIN).
      const { data: existing, error: lookupError } = await supabase
        .from("vehicles")
        .select("id, photo_urls")
        .eq("seller_id", user.id)
        .eq("vin", vehicle.vin)
        .limit(1)
        .maybeSingle();

      // Don't fall through to an insert on a failed lookup: a transient error
      // would read as "no existing vehicle" and duplicate the row.
      if (lookupError) {
        console.error("Failed to look up existing vehicle", lookupError);
        setSaveError("Couldn't save this vehicle, try again in a moment.");
        return;
      }

      const { data, error } = existing
        ? await supabase
            .from("vehicles")
            .update(row)
            .eq("id", existing.id)
            .select("id")
            .single()
        : await supabase.from("vehicles").insert(row).select("id").single();

      if (error || !data) {
        console.error("Failed to save vehicle", error);
        setSaveError("Couldn't save this vehicle, try again in a moment.");
        return;
      }

      setSavedVehicleId(data.id);
      setSellerId(user.id);
      setJustSaved(true);
      // Photos already on this vehicle, so re-saving a VIN you'd added before
      // doesn't let the uploader overwrite them with just the new ones.
      setPhotoUrls(existing?.photo_urls ?? []);
      toast.success(existing ? "Vehicle updated." : "Vehicle saved.");
    } catch (thrown) {
      // getUser() and the queries can throw outright (offline, dropped
      // connection) rather than returning an error — don't leave the seller
      // staring at a button that did nothing.
      console.error("Failed to save vehicle", thrown);
      setSaveError("Couldn't save this vehicle, try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  function handleStartOver() {
    setVin("");
    setVehicle(null);
    setDecodeError(null);
    setOdometer("");
    setCityId("");
    setSaveError(null);
    setSavedVehicleId(null);
    setSellerId(null);
    setPhotoUrls([]);
    setJustSaved(false);
  }

  // Fields lock once you've saved in this sitting. A vehicle loaded back out of the
  // garage stays editable, so you can correct the odometer and save over it.
  const locked = justSaved;
  const cityName = cities.find((city) => city.id === cityId)?.name ?? null;
  const odometerPreview = parseOdometerKm(odometer);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-base">Enter the VIN</CardTitle>
          <CardDescription>
            It&apos;s on the driver&apos;s door jamb, the insurance papers, or the
            base of the windshield.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDecode} className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="vin"
              name="vin"
              value={vin}
              onChange={(event) => {
                setVin(event.target.value.toUpperCase());
                setDecodeError(null);
              }}
              placeholder="17-character VIN"
              maxLength={17}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              disabled={decoding}
              aria-label="VIN"
              aria-invalid={decodeError ? true : undefined}
              aria-describedby={decodeError ? "vin-error" : undefined}
              className="font-mono uppercase tracking-wide"
            />
            <Button type="submit" disabled={decoding || vin.trim().length === 0}>
              {decoding ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="size-4" aria-hidden="true" />
              )}
              {decoding ? "Decoding…" : "Decode VIN"}
            </Button>
          </form>

          {decodeError && (
            <p id="vin-error" role="alert" className="mt-2 text-sm text-destructive">
              {decodeError}
            </p>
          )}
        </CardContent>
      </Card>

      {vehicle && (
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-base">
              Confirm the vehicle
            </CardTitle>
            <CardDescription>
              Decoded from the VIN — add where it is and how far it&apos;s gone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <VehicleCard
              vehicle={{
                vin: vehicle.vin,
                year: vehicle.year,
                make: vehicle.make,
                model: vehicle.model,
                trim: vehicle.trim,
                engine: vehicle.engine,
                transmission: vehicle.transmission,
                body: vehicle.body,
                odometerKm: odometerPreview.ok ? odometerPreview.value : null,
                cityName,
                photoUrl: photoUrls[0] ?? null,
              }}
              onPhotoClick={
                savedVehicleId && sellerId
                  ? () => uploadRef.current?.openPicker()
                  : undefined
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="odometer" className="text-sm font-medium">
                  Odometer (km)
                </label>
                <Input
                  id="odometer"
                  name="odometer"
                  type="text"
                  inputMode="numeric"
                  placeholder="142000"
                  value={odometer}
                  onChange={(event) => {
                    setOdometer(event.target.value);
                    setSaveError(null);
                  }}
                  disabled={locked}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="city" className="text-sm font-medium">
                  Location
                </label>
                <Select
                  value={cityId}
                  onValueChange={(value) => {
                    setCityId(value);
                    setSaveError(null);
                  }}
                  disabled={locked}
                >
                  <SelectTrigger id="city" className="w-full">
                    <SelectValue placeholder="Select a city" />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((city) => (
                      <SelectItem key={city.id} value={city.id}>
                        {city.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {saveError && (
              <p role="alert" className="text-sm text-destructive">
                {saveError}
              </p>
            )}

            {locked ? (
              <p className="border-t pt-4 text-sm font-medium text-primary">
                Saved to your garage.
              </p>
            ) : (
              <div className="space-y-2">
                {savedVehicleId && (
                  <p className="text-sm text-muted-foreground">
                    This VIN is already in your garage — saving updates it.
                  </p>
                )}
                <Button onClick={handleSave} disabled={saving}>
                  {saving && (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  )}
                  {saving
                    ? "Saving…"
                    : savedVehicleId
                      ? "Update vehicle"
                      : "Save vehicle"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {savedVehicleId && sellerId && (
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-base">Add photos</CardTitle>
            <CardDescription>
              Optional, but buyers trust a listing far more when they can see the
              vehicle. Nothing here is analysed by AI — it&apos;s just for them to look
              at.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <VehiclePhotoUpload
              key={savedVehicleId}
              ref={uploadRef}
              vehicleId={savedVehicleId}
              sellerId={sellerId}
              initialUrls={photoUrls}
              onPhotosChange={setPhotoUrls}
            />

            <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Button variant="outline" onClick={handleStartOver}>
                Add another vehicle
              </Button>
              <Button asChild className="ms-auto">
                <Link href={`/sell/review?vehicle=${savedVehicleId}`}>
                  Continue to parts
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

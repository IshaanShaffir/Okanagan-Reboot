"use client";

import * as React from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ACCEPTED_IMAGE_TYPES, downscaleImageFile, validateImageFile } from "@/lib/photos/image";
import {
  listingPhotoObjectPath,
  storagePathFromPublicUrl,
  VEHICLE_PHOTOS_BUCKET,
} from "@/lib/photos/storage";
import { Button } from "@/components/ui/button";

export interface ListingPhotoFieldProps {
  listingId: string;
  sellerId: string;
  imageUrl: string | null;
  /** Called after the listing row is saved with the new photo (or null when removed). */
  onChange: (imageUrl: string | null) => void;
  disabled?: boolean;
}

/**
 * The photo of the part itself (listings.image_url), shown on search results and the
 * listing page. Saves straight away, like vehicle photos: pick a file and it's uploaded,
 * downscaled first, into the seller's own folder in the vehicle-photos bucket.
 */
export function ListingPhotoField({ listingId, sellerId, imageUrl, onChange, disabled }: ListingPhotoFieldProps) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function save(next: string | null) {
    const supabase = createClient();
    const { error: updateError } = await supabase.from("listings").update({ image_url: next }).eq("id", listingId);
    if (updateError) throw updateError;

    // Tidy up the old file, but only if it's one of ours (seeded photos and other
    // sellers' files are left alone; RLS would refuse those anyway).
    const oldPath = imageUrl ? storagePathFromPublicUrl(imageUrl) : null;
    if (oldPath?.startsWith(`${sellerId}/listings/`)) {
      await supabase.storage.from(VEHICLE_PHOTOS_BUCKET).remove([oldPath]);
    }
    onChange(next);
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const invalid = validateImageFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const blob = await downscaleImageFile(file);
      const path = listingPhotoObjectPath(sellerId, listingId);
      const { error: uploadError } = await supabase.storage
        .from(VEHICLE_PHOTOS_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg" });
      if (uploadError) throw uploadError;
      await save(supabase.storage.from(VEHICLE_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl);
    } catch (thrown) {
      console.error("Part photo upload failed", thrown);
      setError(`Couldn't upload ${file.name}, try again in a moment.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    setError(null);
    try {
      await save(null);
    } catch (thrown) {
      console.error("Removing part photo failed", thrown);
      setError("Couldn't remove the photo, try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || disabled;

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">Part photo</p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={locked}
          className="group relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-foreground/25 bg-muted/60 text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none"
          aria-label={imageUrl ? "Replace part photo" : "Add part photo"}
        >
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- user uploads from Supabase storage
            <img src={imageUrl} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
          ) : (
            <Camera className="size-6" aria-hidden="true" />
          )}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-background/70">
              <Loader2 className="size-5 animate-spin text-foreground" aria-hidden="true" />
            </span>
          )}
        </button>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()} disabled={locked}>
              <Camera aria-hidden="true" />
              {imageUrl ? "Replace" : "Upload photo"}
            </Button>
            {imageUrl && (
              <Button type="button" size="sm" variant="ghost" onClick={handleRemove} disabled={locked}>
                <Trash2 aria-hidden="true" />
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            A clear shot of the actual part. It&apos;s what buyers see first.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFile}
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

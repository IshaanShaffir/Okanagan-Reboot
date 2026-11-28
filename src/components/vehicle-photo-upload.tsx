"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  ACCEPTED_IMAGE_TYPES,
  downscaleImageFile,
  validateImageFile,
} from "@/lib/photos/image";
import {
  MAX_PHOTOS_PER_VEHICLE,
  moveItem,
  storagePathFromPublicUrl,
  vehiclePhotoObjectPath,
  VEHICLE_PHOTOS_BUCKET,
} from "@/lib/photos/storage";
import { Button } from "@/components/ui/button";

export interface VehiclePhotoUploadProps {
  vehicleId: string;
  sellerId: string;
  initialUrls?: string[];
  /** Lets the parent mirror the cover photo into its own preview. */
  onPhotosChange?: (urls: string[]) => void;
  /** So another control — the vehicle card's empty photo slot — can open the picker. */
  ref?: React.Ref<VehiclePhotoUploadHandle>;
}

export interface VehiclePhotoUploadHandle {
  openPicker: () => void;
}

export function VehiclePhotoUpload({
  vehicleId,
  sellerId,
  initialUrls = [],
  onPhotosChange,
  ref,
}: VehiclePhotoUploadProps) {
  const [urls, setUrls] = React.useState<string[]>(initialUrls);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useImperativeHandle(ref, () => ({
    openPicker: () => inputRef.current?.click(),
  }));

  const commit = React.useCallback(
    async (next: string[]) => {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("vehicles")
        .update({ photo_urls: next })
        .eq("id", vehicleId);

      if (updateError) {
        console.error("Failed to save photo order", updateError);
        setError("Couldn't save your photos, try again in a moment.");
        return false;
      }

      setUrls(next);
      onPhotosChange?.(next);
      return true;
    },
    [onPhotosChange, vehicleId]
  );

  async function handleFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    // Let the same file be picked again after a failure.
    event.target.value = "";
    if (picked.length === 0) return;

    const room = MAX_PHOTOS_PER_VEHICLE - urls.length;
    if (room <= 0) {
      setError(`You can add up to ${MAX_PHOTOS_PER_VEHICLE} photos.`);
      return;
    }

    const problems: string[] = [];
    const files = picked.slice(0, room);
    if (picked.length > room) {
      problems.push(
        `Only ${room} more photo${room === 1 ? "" : "s"} fit, the rest were skipped.`
      );
    }

    setBusy(true);
    setError(null);

    try {
      const supabase = createClient();
      const uploaded: string[] = [];

      for (const file of files) {
        const invalid = validateImageFile(file);
        if (invalid) {
          problems.push(invalid);
          continue;
        }

        try {
          const blob = await downscaleImageFile(file);
          const path = vehiclePhotoObjectPath(sellerId, vehicleId);
          const { error: uploadError } = await supabase.storage
            .from(VEHICLE_PHOTOS_BUCKET)
            .upload(path, blob, { contentType: "image/jpeg" });

          if (uploadError) {
            console.error("Photo upload failed", uploadError);
            problems.push(`Couldn't upload ${file.name}.`);
            continue;
          }

          const { data } = supabase.storage
            .from(VEHICLE_PHOTOS_BUCKET)
            .getPublicUrl(path);
          uploaded.push(data.publicUrl);
        } catch (thrown) {
          // Most likely an image the browser can't decode (a HEIC that slipped
          // past the type check, a truncated download).
          console.error("Photo processing failed", thrown);
          problems.push(`Couldn't read ${file.name}.`);
        }
      }

      if (uploaded.length > 0) {
        await commit([...urls, ...uploaded]);
      }
      if (problems.length > 0) {
        setError(problems.join(" "));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(index: number) {
    const target = urls[index];
    setBusy(true);
    setError(null);

    try {
      const next = urls.filter((_, i) => i !== index);
      if (!(await commit(next))) return;

      // The row is what buyers read, so dropping the stored object is cleanup:
      // worth doing, not worth failing the removal over.
      const path = storagePathFromPublicUrl(target);
      if (path) {
        const supabase = createClient();
        const { error: removeError } = await supabase.storage
          .from(VEHICLE_PHOTOS_BUCKET)
          .remove([path]);
        if (removeError) {
          console.error("Couldn't delete the stored photo", removeError);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const next = moveItem(urls, index, index + direction);
    if (next === urls) return;

    setBusy(true);
    setError(null);
    try {
      await commit(next);
    } finally {
      setBusy(false);
    }
  }

  const full = urls.length >= MAX_PHOTOS_PER_VEHICLE;

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        multiple
        className="hidden"
        onChange={handleFiles}
      />

      {urls.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {urls.map((url, index) => (
            <li
              key={url}
              className="group relative overflow-hidden rounded-md border bg-muted"
            >
              <div className="aspect-[4/3]">
                {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URLs, same as vehicle-card */}
                <img
                  src={url}
                  alt={index === 0 ? "Cover photo" : `Vehicle photo ${index + 1}`}
                  className="size-full object-cover"
                />
              </div>

              {index === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded bg-background/90 px-1.5 py-0.5 text-[11px] font-medium">
                  Cover
                </span>
              )}

              <button
                type="button"
                onClick={() => handleRemove(index)}
                disabled={busy}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute right-1.5 top-1.5 rounded-full bg-background/90 p-1 text-foreground transition-colors hover:bg-destructive hover:text-white disabled:opacity-50"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>

              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleMove(index, -1)}
                  disabled={busy || index === 0}
                  aria-label={`Move photo ${index + 1} earlier`}
                  className="rounded-full bg-background/90 p-1 transition-colors hover:bg-accent disabled:opacity-30"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(index, 1)}
                  disabled={busy || index === urls.length - 1}
                  aria-label={`Move photo ${index + 1} later`}
                  className="rounded-full bg-background/90 p-1 transition-colors hover:bg-accent disabled:opacity-30"
                >
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={busy || full}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-4" aria-hidden="true" />
          )}
          {urls.length === 0 ? "Add photos" : "Add more"}
        </Button>
        <p className="text-xs text-muted-foreground">
          {full
            ? `Maximum of ${MAX_PHOTOS_PER_VEHICLE} photos.`
            : `JPEG, PNG or WebP · up to ${MAX_PHOTOS_PER_VEHICLE} photos · the first one is the cover`}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

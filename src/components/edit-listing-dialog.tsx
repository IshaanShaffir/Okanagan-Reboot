"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import {
  centsToPriceInput,
  parsePriceToCents,
  type DashboardListing,
  type ListingCondition,
} from "@/lib/listings/dashboard";
import { ListingPhotoField } from "@/components/listing-photo-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CONDITION_OPTIONS: { value: ListingCondition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "used_good", label: "Used – good" },
  { value: "used_fair", label: "Used – fair" },
  { value: "for_parts", label: "For parts" },
];

export interface ListingEdits {
  priceCents: number;
  condition: ListingCondition;
  description: string | null;
}

export interface EditListingDialogProps {
  /** The listing being edited, or null when the dialog is closed. */
  listing: DashboardListing | null;
  sellerId: string;
  onClose: () => void;
  onSave: (listingId: string, edits: ListingEdits) => Promise<boolean>;
  /** The part photo saves on its own, straight away; this mirrors it into the list. */
  onPhotoChange: (listingId: string, imageUrl: string | null) => void;
}

export function EditListingDialog({
  listing,
  sellerId,
  onClose,
  onSave,
  onPhotoChange,
}: EditListingDialogProps) {
  const [saving, setSaving] = React.useState(false);

  return (
    <Dialog
      open={listing !== null}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        {listing && (
          // Keyed by listing id so the form's state initialises from props on
          // mount — no effect syncing props into state when you open a different
          // listing.
          <EditListingForm
            key={listing.id}
            listing={listing}
            sellerId={sellerId}
            onPhotoChange={onPhotoChange}
            saving={saving}
            setSaving={setSaving}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EditListingFormProps {
  listing: DashboardListing;
  sellerId: string;
  onPhotoChange: EditListingDialogProps["onPhotoChange"];
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onClose: () => void;
  onSave: EditListingDialogProps["onSave"];
}

function EditListingForm({
  listing,
  sellerId,
  onPhotoChange,
  saving,
  setSaving,
  onClose,
  onSave,
}: EditListingFormProps) {
  const [price, setPrice] = React.useState(() =>
    centsToPriceInput(listing.priceCents)
  );
  const [condition, setCondition] = React.useState<ListingCondition>(
    listing.condition
  );
  const [description, setDescription] = React.useState(listing.description ?? "");
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = parsePriceToCents(price);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await onSave(listing.id, {
        priceCents: parsed.value,
        condition,
        description: description.trim() === "" ? null : description.trim(),
      });
      if (saved) onClose();
      else setError("Couldn't save those changes, try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-heading">Edit listing</DialogTitle>
        <DialogDescription className="truncate">
          {listing.title}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <ListingPhotoField
          listingId={listing.id}
          sellerId={sellerId}
          imageUrl={listing.imageUrl ?? null}
          onChange={(imageUrl) => onPhotoChange(listing.id, imageUrl)}
          disabled={saving}
        />

        <div className="space-y-1.5">
          <label htmlFor="listing-price" className="text-sm font-medium">
            Price (CAD)
          </label>
          <Input
            id="listing-price"
            inputMode="decimal"
            value={price}
            onChange={(event) => {
              setPrice(event.target.value);
              setError(null);
            }}
            disabled={saving}
            aria-invalid={error ? true : undefined}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="listing-condition" className="text-sm font-medium">
            Condition
          </label>
          <Select
            value={condition}
            onValueChange={(value) => setCondition(value as ListingCondition)}
            disabled={saving}
          >
            <SelectTrigger id="listing-condition" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONDITION_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="listing-description" className="text-sm font-medium">
            Description
          </label>
          <Textarea
            id="listing-description"
            rows={3}
            placeholder="Mileage on the part, why it came off, anything a buyer should know."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={saving}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export const VEHICLE_PHOTOS_BUCKET = "vehicle-photos";

/** How many photos one vehicle can carry. Buyers scroll; sellers don't need 50. */
export const MAX_PHOTOS_PER_VEHICLE = 8;

/**
 * `<seller-id>/<vehicle-id>/<random>.jpg`. The leading folder is the owner's uid
 * because that's what the storage write policies check (#19) — keep it first.
 */
export function vehiclePhotoObjectPath(
  sellerId: string,
  vehicleId: string,
  fileName = crypto.randomUUID()
): string {
  return `${sellerId}/${vehicleId}/${fileName}.jpg`;
}

/**
 * `<seller-id>/listings/<listing-id>/<random>.jpg`: a photo of one part. Same bucket
 * and same owner-first rule as vehicle photos, so the existing storage policies cover it.
 */
export function listingPhotoObjectPath(
  sellerId: string,
  listingId: string,
  fileName = crypto.randomUUID()
): string {
  return `${sellerId}/listings/${listingId}/${fileName}.jpg`;
}

/**
 * Recover the object path from a public URL, so removing a thumbnail can also delete
 * the stored object. Returns null for anything that isn't a public URL for this
 * bucket — a seeded placeholder image, say, which we should leave alone.
 */
export function storagePathFromPublicUrl(
  url: string,
  bucket = VEHICLE_PHOTOS_BUCKET
): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;

  const path = url.slice(index + marker.length).split(/[?#]/)[0];
  return path.length > 0 ? decodeURIComponent(path) : null;
}

/**
 * Move one item within a list, returning a new array. Used by the thumbnail
 * reorder arrows; the first photo is the one buyer pages show as the cover.
 */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

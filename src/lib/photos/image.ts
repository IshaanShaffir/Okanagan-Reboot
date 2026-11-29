/** Longest edge we keep. A 1600px JPEG is plenty for a listing photo on any screen. */
export const MAX_IMAGE_EDGE_PX = 1600;

/** Re-encode quality. 0.82 is the usual sweet spot before artefacts show on photos. */
export const JPEG_QUALITY = 0.82;

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Cap on the file picked, before downscaling. Generous — phone photos are a few MB
 * and we shrink them anyway; this is only here to stop someone feeding a 100MB TIFF
 * to `createImageBitmap`.
 */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

/**
 * Fit a box inside a square of `maxEdge`, keeping the aspect ratio. Never upscales:
 * a small photo is left exactly as it is.
 */
export function fitWithin(
  width: number,
  height: number,
  maxEdge = MAX_IMAGE_EDGE_PX
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return { width, height };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Null when the file is fine, otherwise the message to show the seller. */
export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return `${file.name} isn't a JPEG, PNG or WebP image`;
  }
  if (file.size > MAX_SOURCE_BYTES) {
    return `${file.name} is too large (max 25 MB)`;
  }
  return null;
}

/**
 * Downscale and re-encode to JPEG in the browser, so a 4 MB phone photo uploads as
 * ~300 KB. Falls back to the original file if the canvas path isn't available, which
 * is why callers still get something uploadable either way.
 *
 * Browser-only (canvas + createImageBitmap) — don't call this from a server component.
 */
export async function downscaleImageFile(
  file: File,
  maxEdge = MAX_IMAGE_EDGE_PX,
  quality = JPEG_QUALITY
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxEdge);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) return file;

    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    return blob ?? file;
  } finally {
    bitmap.close();
  }
}

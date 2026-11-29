import { describe, expect, it } from "vitest";
import {
  listingPhotoObjectPath,
  moveItem,
  storagePathFromPublicUrl,
  vehiclePhotoObjectPath,
} from "./storage";

describe("vehiclePhotoObjectPath", () => {
  it("puts the seller's uid first, since that's what the storage policy checks", () => {
    const path = vehiclePhotoObjectPath("seller-1", "vehicle-9", "abc");
    expect(path).toBe("seller-1/vehicle-9/abc.jpg");
    expect(path.split("/")[0]).toBe("seller-1");
  });
});

describe("storagePathFromPublicUrl", () => {
  const base =
    "https://erx.supabase.co/storage/v1/object/public/vehicle-photos/seller-1/vehicle-9/abc.jpg";

  it("recovers the object path", () => {
    expect(storagePathFromPublicUrl(base)).toBe("seller-1/vehicle-9/abc.jpg");
  });

  it("drops query strings and fragments", () => {
    expect(storagePathFromPublicUrl(`${base}?t=123`)).toBe(
      "seller-1/vehicle-9/abc.jpg"
    );
  });

  it("decodes escaped characters", () => {
    expect(
      storagePathFromPublicUrl(
        "https://erx.supabase.co/storage/v1/object/public/vehicle-photos/seller-1/vehicle-9/front%20left.jpg"
      )
    ).toBe("seller-1/vehicle-9/front left.jpg");
  });

  it("returns null for a URL from another bucket or another host", () => {
    expect(
      storagePathFromPublicUrl(
        "https://erx.supabase.co/storage/v1/object/public/other-bucket/x.jpg"
      )
    ).toBeNull();
    expect(storagePathFromPublicUrl("https://example.com/seed-photo.jpg")).toBeNull();
  });

  it("returns null when there's no path after the bucket", () => {
    expect(
      storagePathFromPublicUrl(
        "https://erx.supabase.co/storage/v1/object/public/vehicle-photos/"
      )
    ).toBeNull();
  });
});

describe("moveItem", () => {
  it("moves an item later in the list", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });

  it("moves an item earlier in the list", () => {
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("leaves the list alone for a no-op or out-of-range move", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 1, 1)).toBe(items);
    expect(moveItem(items, -1, 0)).toBe(items);
    expect(moveItem(items, 0, 3)).toBe(items);
  });

  it("doesn't mutate the input", () => {
    const items = ["a", "b", "c"];
    moveItem(items, 0, 2);
    expect(items).toEqual(["a", "b", "c"]);
  });
});

describe("listingPhotoObjectPath", () => {
  it("keeps the seller's uid first, so the storage policies accept it", () => {
    expect(listingPhotoObjectPath("seller-1", "listing-9", "abc")).toBe("seller-1/listings/listing-9/abc.jpg");
  });

  it("uses a fresh random name by default", () => {
    expect(listingPhotoObjectPath("s", "l")).not.toBe(listingPhotoObjectPath("s", "l"));
  });
});

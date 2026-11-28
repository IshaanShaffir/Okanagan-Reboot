import { describe, expect, it } from "vitest";
import { fitWithin, MAX_SOURCE_BYTES, validateImageFile } from "./image";

describe("fitWithin", () => {
  it("scales a portrait phone photo down by its longest edge", () => {
    expect(fitWithin(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("scales a landscape photo down by its longest edge", () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it("never upscales", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1600, 1200, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it("keeps a very wide panorama at least one pixel tall", () => {
    expect(fitWithin(20000, 100, 1600).height).toBe(8);
    expect(fitWithin(20000, 10, 1600).height).toBe(1);
  });
});

function fakeFile(name: string, type: string, size: number): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("validateImageFile", () => {
  it("accepts JPEG, PNG and WebP", () => {
    expect(validateImageFile(fakeFile("a.jpg", "image/jpeg", 2_000_000))).toBeNull();
    expect(validateImageFile(fakeFile("a.png", "image/png", 2_000_000))).toBeNull();
    expect(validateImageFile(fakeFile("a.webp", "image/webp", 2_000_000))).toBeNull();
  });

  it("rejects non-images and formats the browser can't decode", () => {
    expect(validateImageFile(fakeFile("a.pdf", "application/pdf", 1000))).toBe(
      "a.pdf isn't a JPEG, PNG or WebP image"
    );
    expect(validateImageFile(fakeFile("a.heic", "image/heic", 1000))).toBe(
      "a.heic isn't a JPEG, PNG or WebP image"
    );
  });

  it("rejects a file too big to decode", () => {
    expect(validateImageFile(fakeFile("huge.jpg", "image/jpeg", MAX_SOURCE_BYTES + 1))).toBe(
      "huge.jpg is too large (max 25 MB)"
    );
  });
});

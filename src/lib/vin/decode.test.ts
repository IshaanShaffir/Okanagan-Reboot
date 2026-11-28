import { describe, expect, it, vi, afterEach } from "vitest";
import { decodeVinFromNhtsa, InvalidVinError } from "./decode";

const VIN = "1HGCM82633A004352";

function mockNhtsaResponse(result: Record<string, unknown>) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ Count: 1, Results: [result] }),
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("decodeVinFromNhtsa", () => {
  it("maps a valid NHTSA result into our vehicle shape", async () => {
    mockNhtsaResponse({
      Make: "HONDA",
      Model: "Accord",
      ModelYear: "2003",
      Trim: "EX-V6",
      BodyClass: "Coupe",
      TransmissionStyle: "Automatic",
      DisplacementL: "2.998832712",
      EngineCylinders: "6",
    });

    const vehicle = await decodeVinFromNhtsa(VIN);

    expect(vehicle).toEqual({
      vin: VIN,
      year: 2003,
      make: "HONDA",
      model: "Accord",
      trim: "EX-V6",
      engine: "3.0L 6-cyl",
      transmission: "Automatic",
      body: "Coupe",
    });
  });

  it("rounds an ugly float displacement instead of passing it through raw", async () => {
    mockNhtsaResponse({
      Make: "HONDA",
      Model: "Accord",
      DisplacementL: "2.998832712",
      EngineCylinders: "6",
    });

    const vehicle = await decodeVinFromNhtsa(VIN);

    expect(vehicle.engine).toBe("3.0L 6-cyl");
  });

  it("builds engine from only the fields NHTSA actually provided", async () => {
    mockNhtsaResponse({
      Make: "HONDA",
      Model: "Accord",
      EngineCylinders: "6",
    });

    const vehicle = await decodeVinFromNhtsa(VIN);

    expect(vehicle.engine).toBe("6-cyl");
  });

  it("returns a null engine when NHTSA gave no engine fields at all", async () => {
    mockNhtsaResponse({ Make: "HONDA", Model: "Accord" });

    const vehicle = await decodeVinFromNhtsa(VIN);

    expect(vehicle.engine).toBeNull();
  });

  it("treats blank/whitespace-only optional fields as null, not empty strings", async () => {
    mockNhtsaResponse({ Make: "HONDA", Model: "Accord", Trim: "   " });

    const vehicle = await decodeVinFromNhtsa(VIN);

    expect(vehicle.trim).toBeNull();
  });

  it("throws InvalidVinError when Make is missing", async () => {
    mockNhtsaResponse({ Make: "", Model: "Accord", ErrorText: "0" });

    await expect(decodeVinFromNhtsa(VIN)).rejects.toThrow(InvalidVinError);
  });

  it("throws InvalidVinError when Model is missing", async () => {
    mockNhtsaResponse({ Make: "HONDA", Model: null });

    await expect(decodeVinFromNhtsa(VIN)).rejects.toThrow(InvalidVinError);
  });

  it("surfaces NHTSA's ErrorText as the InvalidVinError message", async () => {
    mockNhtsaResponse({ Make: "", Model: "", ErrorText: "6 - Incomplete VIN" });

    await expect(decodeVinFromNhtsa(VIN)).rejects.toThrow("6 - Incomplete VIN");
  });

  it("throws a plain Error (not InvalidVinError) when NHTSA itself is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));

    await expect(decodeVinFromNhtsa(VIN)).rejects.toThrow(/503/);
  });
});

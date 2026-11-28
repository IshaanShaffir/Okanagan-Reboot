import { describe, expect, it } from "vitest";
import {
  MAX_ODOMETER_KM,
  parseOdometerKm,
  validateVinInput,
} from "./sell-vehicle";

describe("validateVinInput", () => {
  it("accepts and uppercases a valid VIN", () => {
    expect(validateVinInput("19xfb2f59fe000001")).toEqual({
      ok: true,
      value: "19XFB2F59FE000001",
    });
  });

  it("trims surrounding whitespace (pasted VINs often carry it)", () => {
    expect(validateVinInput("  19XFB2F59FE000001 ")).toEqual({
      ok: true,
      value: "19XFB2F59FE000001",
    });
  });

  it("rejects a VIN that isn't 17 characters", () => {
    const result = validateVinInput("19XFB2F59FE00");
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ error: "VIN must be exactly 17 characters" });
  });

  it("rejects the letters VINs never use (I, O, Q)", () => {
    const result = validateVinInput("19XFB2F59FE00000O");
    expect(result).toEqual({ ok: false, error: "VIN contains invalid characters" });
  });
});

describe("parseOdometerKm", () => {
  it("parses a whole number", () => {
    expect(parseOdometerKm("142000")).toEqual({ ok: true, value: 142000 });
  });

  it("requires a value", () => {
    expect(parseOdometerKm("   ")).toEqual({
      ok: false,
      error: "Enter the odometer reading",
    });
  });

  it("rejects decimals and junk rather than silently truncating", () => {
    expect(parseOdometerKm("142000.5").ok).toBe(false);
    expect(parseOdometerKm("142k").ok).toBe(false);
    expect(parseOdometerKm("-5").ok).toBe(false);
  });

  it("rejects implausibly high readings", () => {
    expect(parseOdometerKm(String(MAX_ODOMETER_KM)).ok).toBe(true);
    expect(parseOdometerKm(String(MAX_ODOMETER_KM + 1))).toEqual({
      ok: false,
      error: "That odometer reading looks too high",
    });
  });
});

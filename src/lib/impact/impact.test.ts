import { describe, expect, it } from "vitest";
import { EMPTY_IMPACT, formatKg, hasImpact, summarizeImpact, toWeightKg } from "./impact";

describe("toWeightKg", () => {
  it("reads numeric strings, as Supabase returns numeric columns", () => {
    expect(toWeightKg("25.00")).toBe(25);
    expect(toWeightKg(0.75)).toBe(0.75);
  });

  it("treats missing, zero and junk weights as unknown", () => {
    expect(toWeightKg(null)).toBeNull();
    expect(toWeightKg(undefined)).toBeNull();
    expect(toWeightKg("")).toBeNull();
    expect(toWeightKg("0")).toBeNull();
    expect(toWeightKg("abc")).toBeNull();
  });
});

describe("summarizeImpact", () => {
  it("is empty for no listings", () => {
    expect(summarizeImpact([])).toEqual(EMPTY_IMPACT);
  });

  it("counts sold parts as saved and published parts as listed, ignoring drafts", () => {
    expect(
      summarizeImpact([
        { status: "sold", weightKg: 25 },
        { status: "sold", weightKg: 3 },
        { status: "published", weightKg: 150 },
        { status: "draft", weightKg: 75 },
      ]),
    ).toEqual({ savedKg: 28, soldCount: 2, listedKg: 150, listedCount: 1 });
  });

  it("counts a part with no weight without adding kg", () => {
    expect(summarizeImpact([{ status: "sold", weightKg: null }])).toEqual({
      ...EMPTY_IMPACT,
      soldCount: 1,
    });
  });
});

describe("formatKg", () => {
  it("shows one decimal under a kilogram", () => {
    expect(formatKg(0.75)).toBe("~0.8 kg");
  });

  it("rounds to whole kilograms under a tonne", () => {
    expect(formatKg(25)).toBe("~25 kg");
    expect(formatKg(639.6)).toBe("~640 kg");
  });

  it("switches to tonnes from 1,000 kg", () => {
    expect(formatKg(1000)).toBe("~1 t");
    expect(formatKg(1340)).toBe("~1.3 t");
    expect(formatKg(12_480)).toBe("~12 t");
  });
});

describe("hasImpact", () => {
  it("hides figures that would round to nothing", () => {
    expect(hasImpact(0)).toBe(false);
    expect(hasImpact(0.4)).toBe(false);
    expect(hasImpact(0.75)).toBe(true);
  });
});

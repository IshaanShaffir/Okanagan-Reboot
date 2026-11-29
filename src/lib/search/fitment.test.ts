import { describe, expect, it } from "vitest";
import { getFitmentStatus, makeLikePattern, normalizeMake, type ListingFit } from "./fitment";

const civic: ListingFit = { fitMake: "HONDA", fitModel: "Civic", fitYearMin: 2012, fitYearMax: 2015 };
const civic2014 = { year: 2014, make: "Honda", model: "Civic" };

describe("getFitmentStatus", () => {
  it("is likely compatible when make, model and year all fit", () => {
    expect(getFitmentStatus(civic, civic2014)).toBe("likely_compatible");
    expect(getFitmentStatus(civic, { ...civic2014, year: 2012 })).toBe("likely_compatible");
    expect(getFitmentStatus(civic, { ...civic2014, year: 2015 })).toBe("likely_compatible");
  });

  it("asks to check fitment within two years of the range", () => {
    expect(getFitmentStatus(civic, { ...civic2014, year: 2010 })).toBe("check_fitment");
    expect(getFitmentStatus(civic, { ...civic2014, year: 2017 })).toBe("check_fitment");
  });

  it("hides listings further than two years out", () => {
    expect(getFitmentStatus(civic, { ...civic2014, year: 2009 })).toBeNull();
    expect(getFitmentStatus(civic, { ...civic2014, year: 2018 })).toBeNull();
  });

  it("asks to check fitment when the listing has no fit years", () => {
    expect(getFitmentStatus({ ...civic, fitYearMin: null, fitYearMax: null }, civic2014)).toBe(
      "check_fitment",
    );
  });

  it("treats a one-sided range as open-ended", () => {
    const from2012 = { ...civic, fitYearMax: null };
    expect(getFitmentStatus(from2012, { ...civic2014, year: 2020 })).toBe("likely_compatible");
    expect(getFitmentStatus(from2012, { ...civic2014, year: 2010 })).toBe("check_fitment");
  });

  it("hides other makes and models", () => {
    expect(getFitmentStatus(civic, { ...civic2014, model: "Accord" })).toBeNull();
    expect(getFitmentStatus(civic, { ...civic2014, make: "Toyota" })).toBeNull();
    expect(getFitmentStatus({ ...civic, fitMake: null }, civic2014)).toBeNull();
    expect(getFitmentStatus({ ...civic, fitModel: null }, civic2014)).toBeNull();
  });

  it("ignores case, spacing and punctuation", () => {
    const f150: ListingFit = { fitMake: "FORD", fitModel: "F-150", fitYearMin: 2009, fitYearMax: 2014 };
    expect(getFitmentStatus(f150, { year: 2011, make: "ford", model: "F150" })).toBe("likely_compatible");
    expect(getFitmentStatus(f150, { year: 2011, make: " Ford ", model: "f 150" })).toBe("likely_compatible");

    const crv: ListingFit = { fitMake: "HONDA", fitModel: "CR-V", fitYearMin: 2007, fitYearMax: 2011 };
    expect(getFitmentStatus(crv, { year: 2010, make: "honda", model: "crv" })).toBe("likely_compatible");
  });

  it("understands common make nicknames", () => {
    const silverado: ListingFit = { fitMake: "CHEVROLET", fitModel: "Silverado", fitYearMin: 2014, fitYearMax: 2018 };
    expect(getFitmentStatus(silverado, { year: 2016, make: "Chevy", model: "silverado" })).toBe("likely_compatible");
    expect(normalizeMake("VW")).toBe("volkswagen");
  });

  it("matches models that repeat the make, like Mazda3", () => {
    const mazda3: ListingFit = { fitMake: "MAZDA", fitModel: "Mazda3", fitYearMin: 2014, fitYearMax: 2018 };
    expect(getFitmentStatus(mazda3, { year: 2016, make: "Mazda", model: "3" })).toBe("likely_compatible");
    expect(getFitmentStatus(mazda3, { year: 2016, make: "Mazda", model: "Mazda 3" })).toBe("likely_compatible");

    const plain3: ListingFit = { ...mazda3, fitModel: "3" };
    expect(getFitmentStatus(plain3, { year: 2016, make: "Mazda", model: "Mazda3" })).toBe("likely_compatible");
  });
});

describe("makeLikePattern", () => {
  it("loosely matches the stored make, aliases included", () => {
    const matches = (make: string, stored: string) =>
      new RegExp(`^${makeLikePattern(make).replaceAll("%", ".*")}$`, "i").test(stored);
    expect(matches("Honda", "HONDA")).toBe(true);
    expect(matches("chevy", "CHEVROLET")).toBe(true);
    expect(matches("Mercedes", "MERCEDES-BENZ")).toBe(true);
    expect(matches("Honda", "TOYOTA")).toBe(false);
  });

  it("gives no year a 'check fitment' instead of hiding the listing", () => {
    expect(getFitmentStatus(civic, { year: null, make: "Honda", model: "Civic" })).toBe("check_fitment");
  });
});

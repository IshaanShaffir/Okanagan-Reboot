import { describe, expect, it } from "vitest";
import { matchCategory, normalizeTerm, type CategoryOption } from "./match-category";

// A slice of the real #12 vocabulary (supabase/migrations/*_seed_part_categories.sql).
const categories: CategoryOption[] = [
  { id: "headlight", name: "Headlight", synonyms: ["headlamp", "head light", "headlight assembly"] },
  { id: "tail-light", name: "Tail Light", synonyms: ["taillight", "rear light", "tail lamp"] },
  { id: "brake-caliper", name: "Brake Caliper", synonyms: ["caliper", "brake calliper"] },
  { id: "brake-pads", name: "Brake Pads", synonyms: ["brake pad", "pads"] },
  { id: "brake-rotor", name: "Brake Rotor", synonyms: ["rotor", "brake disc"] },
  { id: "engine", name: "Engine", synonyms: ["motor", "engine assembly", "long block"] },
  { id: "ecm", name: "Engine Control Module", synonyms: ["ecu", "ecm", "engine computer"] },
  { id: "side-mirror", name: "Side Mirror", synonyms: ["wing mirror", "door mirror"] },
  { id: "battery", name: "Battery", synonyms: ["car battery", "12v battery"] },
];

const matchIds = (query: string) =>
  matchCategory(query, categories)?.categories.map((c) => c.id) ?? null;
const matchId = (query: string) => {
  const ids = matchIds(query);
  if (ids && ids.length !== 1) throw new Error(`"${query}" matched ${ids.length} categories`);
  return ids?.[0] ?? null;
};

describe("normalizeTerm", () => {
  it("lowercases, strips punctuation and singularises", () => {
    expect(normalizeTerm("  Head-Lights! ")).toBe("head light");
    expect(normalizeTerm("Brake Pads")).toBe("brake pad");
    expect(normalizeTerm("batteries")).toBe("battery");
    expect(normalizeTerm("glass")).toBe("glass");
  });
});

describe("matchCategory", () => {
  it("matches category names regardless of case and plurals", () => {
    expect(matchId("headlight")).toBe("headlight");
    expect(matchId("HEADLIGHTS")).toBe("headlight");
    expect(matchId("brake pads")).toBe("brake-pads");
    expect(matchId("brake pad")).toBe("brake-pads");
  });

  it("matches synonyms", () => {
    expect(matchId("headlamp")).toBe("headlight");
    expect(matchId("taillight")).toBe("tail-light");
    expect(matchId("ECU")).toBe("ecm");
    expect(matchId("wing mirror")).toBe("side-mirror");
    expect(matchId("motor")).toBe("engine");
  });

  it("reports the term that matched", () => {
    expect(matchCategory("headlamps", categories)?.matchedTerm).toBe("headlamp");
  });

  it("finds a term inside a longer query, preferring the most specific", () => {
    expect(matchId("driver side headlight")).toBe("headlight");
    expect(matchId("front brake pads")).toBe("brake-pads");
    expect(matchId("engine control module")).toBe("ecm");
    expect(matchId("used engine computer")).toBe("ecm");
  });

  it("matches a partial word that's part of a term", () => {
    expect(matchId("disc")).toBe("brake-rotor");
    expect(matchId("tail")).toBe("tail-light");
  });

  it("covers every category a broad query partly matches", () => {
    expect(matchIds("brakes")).toEqual(["brake-caliper", "brake-pads", "brake-rotor"]);
    expect(matchCategory("brakes", categories)?.matchedTerm).toBe("brakes");
  });

  it("gives up on queries too vague to be useful", () => {
    const lights: CategoryOption[] = ["Tail Light", "Fog Light", "Interior Light", "Brake Light", "Dome Light"].map(
      (name) => ({ id: name, name, synonyms: [] }),
    );
    expect(matchCategory("light", lights)).toBeNull();
  });

  it("doesn't match within words or on tiny queries", () => {
    expect(matchId("ad")).toBeNull();
    expect(matchId("flux capacitor")).toBeNull();
    expect(matchId("")).toBeNull();
    expect(matchId("   ")).toBeNull();
  });
});

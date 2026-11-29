// Seed marketplace data (#37): invented sellers, vehicles and listings so search (#27) and
// the map (#29) have something believable to show.
//
// Pure and deterministic: no DB calls, and a seeded PRNG, so every run produces the same
// data and `scripts/seed-marketplace.ts` can wipe and re-insert it safely. Only type
// imports here — the script runs this file directly under Node's TypeScript stripping,
// which can't resolve extensionless relative imports or the `@/` alias.

import type { PartCategory } from "../parts/categories";

export type SeedCondition = "new" | "used_good" | "used_fair" | "for_parts";
export type SeedStatus = "published" | "sold";

export interface SeedSeller {
  slug: string;
  email: string;
  displayName: string;
  isBusiness: boolean;
  businessName: string | null;
  cityName: string;
}

export interface SeedListing {
  category: PartCategory;
  title: string;
  description: string;
  condition: SeedCondition;
  priceCents: number;
  fitMake: string;
  fitModel: string;
  fitYearMin: number | null;
  fitYearMax: number | null;
  cityName: string;
  lat: number;
  lng: number;
  status: SeedStatus;
  aiSuggested: boolean;
}

export interface SeedVehicle {
  sellerSlug: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  engine: string;
  transmission: string;
  body: string;
  odometerKm: number;
  cityName: string;
  listings: SeedListing[];
}

export interface SeedMarketplace {
  sellers: SeedSeller[];
  vehicles: SeedVehicle[];
}

export type CityCoordinates = Record<string, { lat: number; lng: number }>;

// Seed accounts are found again by this email on every run. example.com is reserved, so
// nothing is ever delivered anywhere.
export function seedSellerEmail(slug: string): string {
  return `seed+${slug}@example.com`;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

const SELLERS: Omit<SeedSeller, "email">[] = [
  { slug: "okanagan-auto-recyclers", displayName: "Okanagan Auto Recyclers", isBusiness: true, businessName: "Okanagan Auto Recyclers", cityName: "Kelowna" },
  { slug: "valley-pick-n-pull", displayName: "Valley Pick-n-Pull", isBusiness: true, businessName: "Valley Pick-n-Pull", cityName: "Vernon" },
  { slug: "south-okanagan-salvage", displayName: "South Okanagan Salvage", isBusiness: true, businessName: "South Okanagan Salvage", cityName: "Penticton" },
  { slug: "mike-r", displayName: "Mike R.", isBusiness: false, businessName: null, cityName: "West Kelowna" },
  { slug: "priya-s", displayName: "Priya S.", isBusiness: false, businessName: null, cityName: "Lake Country" },
  { slug: "dave-t", displayName: "Dave T.", isBusiness: false, businessName: null, cityName: "Peachland" },
];

type BodyKind = "sedan" | "hatch" | "suv" | "truck" | "van";

interface CatalogVehicle {
  sellerSlug: string;
  year: number;
  // make/model are written the way NHTSA vPIC returns them, because that's what the real
  // publish flow (#21) stores in fit_make/fit_model — search has to treat both the same.
  make: string;
  displayMake: string;
  model: string;
  trim: string;
  engine: string;
  transmission: string;
  body: string;
  kind: BodyKind;
  generation: [number, number];
  ev?: boolean;
  turbo?: boolean;
  manual?: boolean;
  // Always listed, so the example searches on /search (#27) never come back empty.
  mustInclude?: PartCategory[];
}

// The first three match the demo VINs in supabase/seed.sql (#26). Popular models get
// extra donors (some from the next generation, which search shows as "Check fitment"),
// so a typical search returns several listings instead of one.
const VEHICLES: CatalogVehicle[] = [
  { sellerSlug: "okanagan-auto-recyclers", year: 2015, make: "HONDA", displayMake: "Honda", model: "Civic", trim: "LX", engine: "1.8L 4-cyl", transmission: "CVT", body: "Sedan", kind: "sedan", generation: [2012, 2015], mustInclude: ["Headlight"] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2011, make: "FORD", displayMake: "Ford", model: "F-150", trim: "XLT", engine: "3.5L V6 EcoBoost", transmission: "6-speed automatic", body: "Pickup", kind: "truck", generation: [2009, 2014], turbo: true, mustInclude: ["Tailgate"] },
  { sellerSlug: "valley-pick-n-pull", year: 2018, make: "TESLA", displayMake: "Tesla", model: "Model 3", trim: "Long Range", engine: "Dual motor electric", transmission: "Single-speed", body: "Sedan", kind: "sedan", generation: [2017, 2023], ev: true, mustInclude: ["Side Mirror"] },
  { sellerSlug: "valley-pick-n-pull", year: 2013, make: "HONDA", displayMake: "Honda", model: "Civic", trim: "EX", engine: "1.8L 4-cyl", transmission: "5-speed automatic", body: "Sedan", kind: "sedan", generation: [2012, 2015], mustInclude: ["Headlight"] },
  { sellerSlug: "south-okanagan-salvage", year: 2017, make: "HONDA", displayMake: "Honda", model: "Civic", trim: "LX", engine: "2.0L 4-cyl", transmission: "CVT", body: "Sedan", kind: "sedan", generation: [2016, 2021] },
  { sellerSlug: "south-okanagan-salvage", year: 2013, make: "FORD", displayMake: "Ford", model: "F-150", trim: "XLT", engine: "5.0L V8", transmission: "6-speed automatic", body: "Pickup", kind: "truck", generation: [2009, 2014], mustInclude: ["Tailgate"] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2016, make: "FORD", displayMake: "Ford", model: "F-150", trim: "Lariat", engine: "2.7L V6 EcoBoost", transmission: "6-speed automatic", body: "Pickup", kind: "truck", generation: [2015, 2020], turbo: true },
  { sellerSlug: "okanagan-auto-recyclers", year: 2020, make: "TESLA", displayMake: "Tesla", model: "Model 3", trim: "Standard Range Plus", engine: "Single motor electric", transmission: "Single-speed", body: "Sedan", kind: "sedan", generation: [2017, 2023], ev: true, mustInclude: ["Side Mirror"] },
  { sellerSlug: "south-okanagan-salvage", year: 2016, make: "TOYOTA", displayMake: "Toyota", model: "RAV4", trim: "XLE", engine: "2.5L 4-cyl", transmission: "6-speed automatic", body: "SUV", kind: "suv", generation: [2013, 2018] },
  { sellerSlug: "valley-pick-n-pull", year: 2017, make: "CHEVROLET", displayMake: "Chevrolet", model: "Silverado", trim: "1500 LT", engine: "5.3L V8", transmission: "6-speed automatic", body: "Pickup", kind: "truck", generation: [2014, 2018] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2015, make: "TOYOTA", displayMake: "Toyota", model: "Corolla", trim: "S", engine: "1.8L 4-cyl", transmission: "CVT", body: "Sedan", kind: "sedan", generation: [2014, 2019] },
  { sellerSlug: "valley-pick-n-pull", year: 2011, make: "HONDA", displayMake: "Honda", model: "CR-V", trim: "LX", engine: "2.4L 4-cyl", transmission: "5-speed automatic", body: "SUV", kind: "suv", generation: [2007, 2011] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2014, make: "TOYOTA", displayMake: "Toyota", model: "Tacoma", trim: "SR5", engine: "4.0L V6", transmission: "5-speed automatic", body: "Pickup", kind: "truck", generation: [2005, 2015] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2014, make: "CHEVROLET", displayMake: "Chevrolet", model: "Silverado", trim: "1500 LT", engine: "5.3L V8", transmission: "6-speed automatic", body: "Pickup", kind: "truck", generation: [2014, 2018] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2017, make: "TOYOTA", displayMake: "Toyota", model: "Corolla", trim: "LE", engine: "1.8L 4-cyl", transmission: "CVT", body: "Sedan", kind: "sedan", generation: [2014, 2019] },
  { sellerSlug: "okanagan-auto-recyclers", year: 2013, make: "SUBARU", displayMake: "Subaru", model: "Outback", trim: "2.5i", engine: "2.5L flat-4", transmission: "CVT", body: "Wagon", kind: "suv", generation: [2010, 2014] },
  { sellerSlug: "valley-pick-n-pull", year: 2016, make: "RAM", displayMake: "Ram", model: "1500", trim: "SLT", engine: "5.7L V8 HEMI", transmission: "8-speed automatic", body: "Pickup", kind: "truck", generation: [2009, 2018] },
  { sellerSlug: "valley-pick-n-pull", year: 2013, make: "TOYOTA", displayMake: "Toyota", model: "RAV4", trim: "LE", engine: "2.5L 4-cyl", transmission: "6-speed automatic", body: "SUV", kind: "suv", generation: [2013, 2018] },
  { sellerSlug: "valley-pick-n-pull", year: 2013, make: "DODGE", displayMake: "Dodge", model: "Grand Caravan", trim: "SXT", engine: "3.6L V6", transmission: "6-speed automatic", body: "Minivan", kind: "van", generation: [2011, 2020] },
  { sellerSlug: "south-okanagan-salvage", year: 2012, make: "TOYOTA", displayMake: "Toyota", model: "Tacoma", trim: "TRD Off-Road", engine: "4.0L V6", transmission: "6-speed manual", body: "Pickup", kind: "truck", generation: [2005, 2015], manual: true },
  { sellerSlug: "south-okanagan-salvage", year: 2016, make: "HONDA", displayMake: "Honda", model: "Accord", trim: "EX", engine: "2.4L 4-cyl", transmission: "CVT", body: "Sedan", kind: "sedan", generation: [2013, 2017] },
  { sellerSlug: "south-okanagan-salvage", year: 2014, make: "GMC", displayMake: "GMC", model: "Sierra", trim: "1500 SLE", engine: "5.3L V8", transmission: "6-speed automatic", body: "Pickup", kind: "truck", generation: [2014, 2018] },
  { sellerSlug: "south-okanagan-salvage", year: 2013, make: "JEEP", displayMake: "Jeep", model: "Wrangler", trim: "Sahara", engine: "3.6L V6", transmission: "6-speed manual", body: "SUV", kind: "suv", generation: [2007, 2018], manual: true },
  { sellerSlug: "mike-r", year: 2010, make: "HONDA", displayMake: "Honda", model: "CR-V", trim: "EX-L", engine: "2.4L 4-cyl", transmission: "5-speed automatic", body: "SUV", kind: "suv", generation: [2007, 2011] },
  { sellerSlug: "mike-r", year: 2017, make: "FORD", displayMake: "Ford", model: "Escape", trim: "SE", engine: "1.5L EcoBoost", transmission: "6-speed automatic", body: "SUV", kind: "suv", generation: [2013, 2019], turbo: true },
  { sellerSlug: "priya-s", year: 2016, make: "MAZDA", displayMake: "Mazda", model: "Mazda3", trim: "GS", engine: "2.0L 4-cyl", transmission: "6-speed manual", body: "Hatchback", kind: "hatch", generation: [2014, 2018], manual: true },
  { sellerSlug: "priya-s", year: 2015, make: "HYUNDAI", displayMake: "Hyundai", model: "Elantra", trim: "GL", engine: "1.8L 4-cyl", transmission: "6-speed automatic", body: "Sedan", kind: "sedan", generation: [2011, 2016] },
  { sellerSlug: "dave-t", year: 2015, make: "SUBARU", displayMake: "Subaru", model: "Forester", trim: "2.5i Touring", engine: "2.5L flat-4", transmission: "6-speed manual", body: "SUV", kind: "suv", generation: [2014, 2018], manual: true },
  { sellerSlug: "dave-t", year: 2012, make: "VOLKSWAGEN", displayMake: "Volkswagen", model: "Golf", trim: "Comfortline", engine: "2.5L 5-cyl", transmission: "5-speed manual", body: "Hatchback", kind: "hatch", generation: [2010, 2014], manual: true },
];

// Typical used price ranges in CAD dollars, before condition and quantity adjustments.
const PRICE_RANGES: Record<PartCategory, [number, number]> = {
  Engine: [800, 3500],
  "Cylinder Head": [200, 700],
  "Intake Manifold": [60, 250],
  "Exhaust Manifold": [60, 250],
  Radiator: [60, 200],
  "Water Pump": [30, 120],
  Turbocharger: [250, 900],
  "Fuel Pump": [50, 200],
  "Oil Pan": [40, 150],
  "Cooling Fan": [50, 180],
  Transmission: [600, 2500],
  Clutch: [80, 300],
  Differential: [250, 900],
  "Drive Shaft": [100, 400],
  "CV Axle": [40, 150],
  Alternator: [60, 220],
  Starter: [50, 180],
  Battery: [40, 150],
  Headlight: [80, 450],
  "Tail Light": [40, 250],
  "Fog Light": [20, 90],
  "Engine Control Module": [80, 350],
  "Wiring Harness": [50, 300],
  Hood: [120, 450],
  Door: [150, 550],
  Fender: [70, 250],
  "Bumper Cover": [100, 400],
  "Side Mirror": [50, 250],
  "Trunk Lid": [100, 350],
  Tailgate: [200, 700],
  Grille: [50, 250],
  Windshield: [120, 400],
  "Window Glass": [40, 150],
  Seat: [80, 400],
  "Steering Wheel": [50, 250],
  Dashboard: [150, 500],
  "Instrument Cluster": [60, 300],
  "Infotainment System": [100, 600],
  "Centre Console": [50, 250],
  "Shock Absorber": [25, 90],
  Strut: [40, 150],
  "Control Arm": [30, 120],
  "Steering Rack": [100, 400],
  "Coil Spring": [20, 80],
  "Brake Caliper": [30, 120],
  "Brake Rotor": [20, 80],
  "Brake Pads": [15, 60],
  Wheel: [60, 250],
  Tire: [40, 180],
  "Wheel Hub": [40, 150],
};

const SIDES = ["Driver side", "Passenger side"];
const CORNERS = ["Front left", "Front right", "Rear left", "Rear right"];
const DOORS = ["Front driver", "Front passenger", "Rear driver", "Rear passenger"];

// Qualifier → price multiplier. Most are 1; sets of wheels/tires cost more.
const QUALIFIERS: Partial<Record<PartCategory, [string, number][]>> = {
  Headlight: SIDES.map((s) => [s, 1]),
  "Tail Light": SIDES.map((s) => [s, 1]),
  "Fog Light": SIDES.map((s) => [s, 1]),
  "Side Mirror": SIDES.map((s) => [s, 1]),
  Fender: SIDES.map((s) => [s, 1]),
  Door: DOORS.map((s) => [s, 1]),
  "Window Glass": DOORS.map((s) => [s, 1]),
  Seat: [["Driver seat", 1], ["Passenger seat", 1], ["Rear bench", 1.3]],
  "Bumper Cover": [["Front", 1], ["Rear", 1]],
  Strut: CORNERS.map((s) => [s, 1]),
  "Shock Absorber": CORNERS.map((s) => [s, 1]),
  "Coil Spring": CORNERS.map((s) => [s, 1]),
  "Control Arm": [["Front left lower", 1], ["Front right lower", 1]],
  "CV Axle": [["Front left", 1], ["Front right", 1]],
  "Brake Caliper": CORNERS.map((s) => [s, 1]),
  Wheel: [["Set of 4", 3.2], ["Single", 1]],
  Tire: [["Set of 4", 3.2], ["Pair", 1.8], ["Single", 1]],
};

const EV_EXCLUDED: PartCategory[] = [
  "Engine", "Cylinder Head", "Intake Manifold", "Exhaust Manifold", "Radiator", "Water Pump",
  "Turbocharger", "Fuel Pump", "Oil Pan", "Transmission", "Clutch", "Differential",
  "Drive Shaft", "Alternator", "Starter", "Engine Control Module",
];

export function applicableCategories(vehicle: {
  kind: BodyKind;
  ev?: boolean;
  turbo?: boolean;
  manual?: boolean;
}): PartCategory[] {
  const all = Object.keys(PRICE_RANGES) as PartCategory[];
  return all.filter((category) => {
    if (vehicle.ev && EV_EXCLUDED.includes(category)) return false;
    if (category === "Turbocharger" && !vehicle.turbo) return false;
    if (category === "Clutch" && !vehicle.manual) return false;
    if (category === "Trunk Lid" && vehicle.kind !== "sedan") return false;
    if (category === "Tailgate" && vehicle.kind === "sedan") return false;
    if (
      (category === "Drive Shaft" || category === "Differential") &&
      vehicle.kind !== "truck" &&
      vehicle.kind !== "suv"
    ) {
      return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// Generator
// ---------------------------------------------------------------------------

// mulberry32: tiny, fast and good enough for fake data.
function createRng(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    chance: (p: number) => next() < p,
    shuffle: <T>(items: readonly T[]): T[] => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

type Rng = ReturnType<typeof createRng>;

const VIN_CHARS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789"; // no I, O, Q

function fakeVin(rng: Rng): string {
  let vin = "";
  for (let i = 0; i < 17; i++) vin += rng.pick([...VIN_CHARS]);
  return vin;
}

const CONDITION_WEIGHTS: [SeedCondition, number][] = [
  ["used_good", 0.5],
  ["used_fair", 0.3],
  ["for_parts", 0.1],
  ["new", 0.1],
];

const CONDITION_PRICE_FACTOR: Record<SeedCondition, number> = {
  new: 1.25,
  used_good: 1,
  used_fair: 0.75,
  for_parts: 0.4,
};

function pickCondition(rng: Rng): SeedCondition {
  let roll = rng.next();
  for (const [condition, weight] of CONDITION_WEIGHTS) {
    if (roll < weight) return condition;
    roll -= weight;
  }
  return "used_good";
}

function describe(condition: SeedCondition, vehicle: CatalogVehicle, odometerKm: number): string {
  const source = `${vehicle.year} ${vehicle.displayMake} ${vehicle.model}`;
  const km = odometerKm.toLocaleString("en-CA");
  switch (condition) {
    case "new":
      return `New, never installed — bought for the ${source} before it came off the road.`;
    case "used_good":
      return `Pulled from a ${source} with ${km} km. Working when removed, light wear.`;
    case "used_fair":
      return `From a ${source} with ${km} km. Works, but shows its age — priced accordingly.`;
    case "for_parts":
      return `Sold as-is for parts or rebuild, from a ${source}. Untested.`;
  }
}

function fitYears(rng: Rng, vehicle: CatalogVehicle): [number | null, number | null] {
  const [genMin, genMax] = vehicle.generation;
  const roll = rng.next();
  if (roll < 0.05) return [null, null]; // a few with unknown fit, to exercise "Check fitment"
  if (roll < 0.2) {
    return [Math.max(genMin, vehicle.year - 1), Math.min(genMax, vehicle.year + 1)];
  }
  return [genMin, genMax];
}

export function generateMarketplace(cities: CityCoordinates, seed = 37): SeedMarketplace {
  const rng = createRng(seed);
  const sellers: SeedSeller[] = SELLERS.map((s) => ({ ...s, email: seedSellerEmail(s.slug) }));
  const sellerBySlug = new Map(sellers.map((s) => [s.slug, s]));

  const vehicles = VEHICLES.map((catalog): SeedVehicle => {
    const seller = sellerBySlug.get(catalog.sellerSlug);
    if (!seller) throw new Error(`Unknown seller ${catalog.sellerSlug}`);
    const city = cities[seller.cityName];
    if (!city) throw new Error(`City "${seller.cityName}" not found — is the cities table seeded?`);

    // Yards list at their lot; private sellers get a small offset (~500 m), matching
    // getListingCoordinates in src/lib/listings/publish.ts.
    const lat = seller.isBusiness ? city.lat : city.lat + (rng.next() * 2 - 1) * 0.005;
    const lng = seller.isBusiness ? city.lng : city.lng + (rng.next() * 2 - 1) * 0.005;

    const odometerKm = Math.round(((2026 - catalog.year) * rng.int(14000, 24000)) / 100) * 100;
    const count = seller.isBusiness ? rng.int(18, 26) : rng.int(10, 16);
    const mustInclude = catalog.mustInclude ?? [];
    const others = applicableCategories(catalog).filter((c) => !mustInclude.includes(c));
    const categories = [
      ...mustInclude,
      ...rng.shuffle(others).slice(0, count - mustInclude.length),
    ];

    const listings = categories.map((category): SeedListing => {
      const condition = pickCondition(rng);
      const [qualifier, quantityFactor] = QUALIFIERS[category]
        ? rng.pick(QUALIFIERS[category]!)
        : [null, 1];
      const [low, high] = PRICE_RANGES[category];
      const dollars = (low + rng.next() * (high - low)) * CONDITION_PRICE_FACTOR[condition] * quantityFactor;
      const priceCents = Math.max(5, Math.round(dollars / 5) * 5) * 100;
      const [fitYearMin, fitYearMax] = fitYears(rng, catalog);

      return {
        category,
        title: `${catalog.year} ${catalog.displayMake} ${catalog.model} ${category}${qualifier ? ` – ${qualifier}` : ""}`,
        description: describe(condition, catalog, odometerKm),
        condition,
        priceCents,
        fitMake: catalog.make,
        fitModel: catalog.model,
        fitYearMin,
        fitYearMax,
        cityName: seller.cityName,
        lat,
        lng,
        status: rng.chance(0.08) ? "sold" : "published",
        aiSuggested: rng.chance(seller.isBusiness ? 0.5 : 0.85),
      };
    });

    return {
      sellerSlug: seller.slug,
      vin: fakeVin(rng),
      year: catalog.year,
      make: catalog.make,
      model: catalog.model,
      trim: catalog.trim,
      engine: catalog.engine,
      transmission: catalog.transmission,
      body: catalog.body,
      odometerKm,
      cityName: seller.cityName,
      listings,
    };
  });

  return { sellers, vehicles };
}

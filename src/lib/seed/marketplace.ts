// Seed marketplace data (#37): a small, hand-written set of sellers, donor vehicles and
// listings so search (#27), the map (#29) and listing pages (#30) have something
// believable to show, with real photos (see ./photos.ts).
//
// Pure and deterministic: no DB calls, and a seeded PRNG for the few generated values
// (VINs, private sellers' map offsets), so every run produces the same data and
// `scripts/seed-marketplace.mts` can wipe and re-insert it safely. Only type imports and
// explicit `.ts` paths here: the script runs this file directly under Node's TypeScript
// stripping, which can't resolve extensionless relative imports or the `@/` alias.

import type { PartCategory } from "../parts/categories";
import type { SeedPhotoKey } from "./photos";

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
  /** A real photo of this part type, or null to show the donor car. */
  photo: SeedPhotoKey | null;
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
  photo: SeedPhotoKey;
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

interface CatalogListing {
  category: PartCategory;
  /** "Driver side", "Set of 4"…; appended to the title after a dash. */
  qualifier?: string;
  condition: SeedCondition;
  price: number;
  /** What the seller would actually say about this part. */
  notes: string;
  /** Overrides the donor's generation; null/null means fitment unknown. */
  fit?: [number | null, number | null];
  sold?: boolean;
  ai?: boolean;
}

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
  odometerKm: number;
  /** Model years this donor's parts usually fit. */
  generation: [number, number];
  photo: SeedPhotoKey;
  listings: CatalogListing[];
}

// The first few cover the example searches on /search (src/lib/search/examples.ts):
// two donors each for the 2015 Civic headlight, 2011 F-150 tailgate and 2018 Model 3
// side mirror, so each example returns more than one result.
const VEHICLES: CatalogVehicle[] = [
  {
    sellerSlug: "okanagan-auto-recyclers", year: 2015, make: "HONDA", displayMake: "Honda", model: "Civic", trim: "LX",
    engine: "1.8L 4-cyl", transmission: "CVT", body: "Sedan", odometerKm: 148_000, generation: [2012, 2015], photo: "civic-2015",
    listings: [
      { category: "Headlight", qualifier: "Driver side", condition: "used_good", price: 185, notes: "Clear lens, no haze or cracks. All mounting tabs intact, bulbs included." },
      { category: "Headlight", qualifier: "Passenger side", condition: "used_fair", price: 140, notes: "Light hazing on the lens that polishes out. Tabs intact.", ai: true },
      { category: "Alternator", condition: "used_good", price: 120, notes: "Bench tested at 14.2 V before removal. Pulley spins smooth and quiet.", ai: true },
      { category: "Bumper Cover", qualifier: "Front", condition: "used_fair", price: 160, notes: "Taco Blue paint. Scuff on the lower lip, no cracks or broken clips." },
      { category: "Side Mirror", qualifier: "Driver side", condition: "used_good", price: 90, notes: "Power mirror, glass and motor both work. Harness connector included." },
    ],
  },
  {
    sellerSlug: "valley-pick-n-pull", year: 2013, make: "HONDA", displayMake: "Honda", model: "Civic", trim: "EX",
    engine: "1.8L 4-cyl", transmission: "5-speed automatic", body: "Sedan", odometerKm: 172_400, generation: [2012, 2015], photo: "civic-2013",
    listings: [
      { category: "Headlight", qualifier: "Driver side", condition: "used_good", price: 165, notes: "Clean lens, adjusters work. One upper tab repaired with epoxy, holds solid.", ai: true },
      { category: "Tail Light", qualifier: "Passenger side", condition: "used_good", price: 75, notes: "No cracks, seal is good, no moisture inside." },
      { category: "Door", qualifier: "Front driver", condition: "used_fair", price: 220, notes: "Complete with glass, regulator and lock. Small dent below the handle.", sold: true },
      { category: "Seat", qualifier: "Driver seat", condition: "used_good", price: 140, notes: "Grey cloth, no tears or stains. Manual adjust works.", ai: true },
    ],
  },
  {
    sellerSlug: "okanagan-auto-recyclers", year: 2011, make: "FORD", displayMake: "Ford", model: "F-150", trim: "XLT",
    engine: "3.5L V6 EcoBoost", transmission: "6-speed automatic", body: "Pickup", odometerKm: 231_000, generation: [2009, 2014], photo: "f150-2011",
    listings: [
      { category: "Tailgate", condition: "used_good", price: 420, notes: "Silver, straight with no dents. Handle, latches and cables all work." },
      { category: "Headlight", qualifier: "Driver side", condition: "used_good", price: 130, notes: "Chrome housing, clear lens. Bulbs not included.", ai: true },
      { category: "Side Mirror", qualifier: "Passenger side", condition: "used_fair", price: 110, notes: "Power heated mirror with signal. Cap is scratched, everything works." },
      { category: "Transmission", condition: "used_good", price: 1450, notes: "6R80, shifted clean before the truck was pulled. 90-day yard warranty." },
      { category: "Turbocharger", qualifier: "Driver side", condition: "used_fair", price: 380, notes: "No shaft play, some oil seepage at the inlet. Priced to sell.", ai: true },
      { category: "Alternator", condition: "used_good", price: 140, notes: "200 A unit, tested good. Comes with the bracket bolts.", ai: true },
    ],
  },
  {
    sellerSlug: "south-okanagan-salvage", year: 2013, make: "FORD", displayMake: "Ford", model: "F-150", trim: "XLT",
    engine: "5.0L V8", transmission: "6-speed automatic", body: "Pickup", odometerKm: 198_500, generation: [2009, 2014], photo: "f150-2013",
    listings: [
      { category: "Tailgate", condition: "used_fair", price: 340, notes: "Dark blue. Bed-liner rub marks on the inside skin, opens and locks fine." },
      { category: "Grille", condition: "used_good", price: 180, notes: "Chrome bar grille, no broken tabs. Minor rock chips." },
      { category: "Battery", condition: "used_good", price: 90, notes: "Group 65, about eight months old. Holds charge, tested at 12.6 V." },
      { category: "Wheel", qualifier: "Set of 4", condition: "used_good", price: 520, notes: "18\" factory alloys, 6x135. No curb rash, lug nuts included.", ai: true },
    ],
  },
  {
    sellerSlug: "valley-pick-n-pull", year: 2018, make: "TESLA", displayMake: "Tesla", model: "Model 3", trim: "Long Range",
    engine: "Dual motor electric", transmission: "Single-speed", body: "Sedan", odometerKm: 96_000, generation: [2017, 2023], photo: "model3-2018",
    listings: [
      { category: "Side Mirror", qualifier: "Driver side", condition: "used_good", price: 240, notes: "Power fold, heated, camera intact. White cap, no scratches." },
      { category: "Headlight", qualifier: "Passenger side", condition: "used_good", price: 380, notes: "LED unit, all segments light up. Lens has no chips." },
      { category: "Seat", qualifier: "Passenger seat", condition: "used_good", price: 260, notes: "Black vegan leather, heaters work. Airbag removed (not sold)." },
      { category: "Tail Light", qualifier: "Driver side", condition: "used_good", price: 150, notes: "Outer quarter-panel lamp, no cracks, connector intact." },
      { category: "Infotainment System", condition: "used_good", price: 650, notes: "15\" centre touchscreen, no dead pixels or delamination. MCU not included.", ai: true },
    ],
  },
  {
    sellerSlug: "okanagan-auto-recyclers", year: 2020, make: "TESLA", displayMake: "Tesla", model: "Model 3", trim: "Standard Range Plus",
    engine: "Single motor electric", transmission: "Single-speed", body: "Sedan", odometerKm: 61_000, generation: [2017, 2023], photo: "model3-2020",
    listings: [
      { category: "Side Mirror", qualifier: "Passenger side", condition: "used_good", price: 220, notes: "Power fold and heat both work. Small scuff on the cap." },
      { category: "Trunk Lid", condition: "used_fair", price: 310, notes: "Pearl white, spoiler lip intact. Dent near the latch, no rust." },
      { category: "Wheel", qualifier: "Set of 4", condition: "used_good", price: 780, notes: "18\" Aero wheels with caps. Light rash on one rim." },
      { category: "Steering Wheel", condition: "used_good", price: 180, notes: "Scroll buttons work, no wear on the leather. Airbag not included.", sold: true },
    ],
  },
  {
    sellerSlug: "south-okanagan-salvage", year: 2016, make: "TOYOTA", displayMake: "Toyota", model: "RAV4", trim: "XLE",
    engine: "2.5L 4-cyl", transmission: "6-speed automatic", body: "SUV", odometerKm: 167_000, generation: [2013, 2018], photo: "rav4-2016",
    listings: [
      { category: "Tailgate", condition: "used_good", price: 360, notes: "Red liftgate with glass, wiper motor and camera. Struts included." },
      { category: "Headlight", qualifier: "Driver side", condition: "used_good", price: 210, notes: "Halogen projector, clear lens, all tabs intact.", ai: true },
      { category: "Instrument Cluster", condition: "used_good", price: 120, notes: "All gauges sweep at start-up. Odometer reads 167,000 km." },
      { category: "Radiator", condition: "used_good", price: 95, notes: "Pressure tested, no leaks. Plastic tanks are clean, no cracks.", ai: true },
    ],
  },
  {
    sellerSlug: "valley-pick-n-pull", year: 2017, make: "CHEVROLET", displayMake: "Chevrolet", model: "Silverado", trim: "1500 LT",
    engine: "5.3L V8", transmission: "6-speed automatic", body: "Pickup", odometerKm: 184_000, generation: [2014, 2018], photo: "silverado-2017",
    listings: [
      { category: "Tailgate", condition: "used_good", price: 450, notes: "EZ-Lift tailgate, black. Straight, latches work, camera included." },
      { category: "Bumper Cover", qualifier: "Front", condition: "used_fair", price: 260, notes: "Chrome bumper face bar, one small dimple, no rust through." },
      { category: "Transmission", condition: "used_good", price: 1600, notes: "6L80, clean fluid, no codes before removal. 90-day yard warranty.", ai: true },
      { category: "Seat", qualifier: "Rear bench", condition: "used_good", price: 220, notes: "Crew-cab 60/40 bench, cloth. Folds and latches properly." },
    ],
  },
  {
    sellerSlug: "okanagan-auto-recyclers", year: 2015, make: "TOYOTA", displayMake: "Toyota", model: "Corolla", trim: "S",
    engine: "1.8L 4-cyl", transmission: "CVT", body: "Sedan", odometerKm: 158_000, generation: [2014, 2019], photo: "corolla-2015",
    listings: [
      { category: "Headlight", qualifier: "Driver side", condition: "used_good", price: 175, notes: "LED low beam, clear lens, no cracked tabs." },
      { category: "Hood", condition: "used_good", price: 210, notes: "Barcelona Red, straight. A few stone chips on the leading edge." },
      { category: "Fender", qualifier: "Passenger side", condition: "used_fair", price: 95, notes: "Red, small crease near the wheel arch. Liner not included.", ai: true },
      { category: "Starter", condition: "used_good", price: 70, notes: "Cranked strong before removal. Bench tested.", ai: true },
    ],
  },
  {
    sellerSlug: "mike-r", year: 2010, make: "HONDA", displayMake: "Honda", model: "CR-V", trim: "EX-L",
    engine: "2.4L 4-cyl", transmission: "5-speed automatic", body: "SUV", odometerKm: 241_000, generation: [2007, 2011], photo: "crv-2010",
    listings: [
      { category: "Tailgate", condition: "used_fair", price: 180, notes: "Black, a few door dings. Glass, wiper and lock all work. Pick up in West Kelowna.", ai: true },
      { category: "Seat", qualifier: "Driver seat", condition: "used_fair", price: 120, notes: "Grey leather, heater works. Wear on the side bolster.", ai: true },
      { category: "Wheel", qualifier: "Set of 4", condition: "used_good", price: 340, notes: "17\" alloys with Nokian winter tires, about 60% tread left." },
      { category: "Side Mirror", qualifier: "Driver side", condition: "used_good", price: 60, notes: "Power mirror, black cap. Works as it should." },
    ],
  },
  {
    sellerSlug: "priya-s", year: 2016, make: "MAZDA", displayMake: "Mazda", model: "Mazda3", trim: "GS",
    engine: "2.0L 4-cyl", transmission: "6-speed manual", body: "Hatchback", odometerKm: 139_000, generation: [2014, 2018], photo: "mazda3-2016",
    listings: [
      { category: "Tail Light", qualifier: "Driver side", condition: "used_good", price: 85, notes: "Hatchback tail light, no cracks or fogging.", ai: true },
      { category: "Clutch", condition: "new", price: 140, notes: "Brand new clutch kit, still boxed. Bought it right before the car was written off." },
      { category: "Headlight", qualifier: "Passenger side", condition: "used_good", price: 160, notes: "Halogen, clear lens. Can meet in Lake Country or Kelowna.", ai: true },
      { category: "Steering Wheel", condition: "used_good", price: 70, notes: "Leather, audio and cruise buttons work. Airbag not included.", fit: [null, null] },
    ],
  },
  {
    sellerSlug: "dave-t", year: 2013, make: "JEEP", displayMake: "Jeep", model: "Wrangler", trim: "Sahara",
    engine: "3.6L V6", transmission: "6-speed manual", body: "SUV", odometerKm: 176_000, generation: [2007, 2018], photo: "wrangler-2013",
    listings: [
      { category: "Door", qualifier: "Front driver", condition: "used_good", price: 380, notes: "Full hard door, Deep Cherry Red. Power window and lock work." },
      { category: "Hood", condition: "used_fair", price: 260, notes: "Stock hood, latches included. Some clear-coat peel on top." },
      { category: "Wheel", qualifier: "Set of 4", condition: "used_good", price: 480, notes: "18\" Sahara alloys, 5x5. Tires are toast, priced for the wheels only." },
      { category: "Grille", condition: "used_good", price: 150, notes: "Seven-slot grille with inserts. No broken clips.", ai: true },
      { category: "Seat", qualifier: "Passenger seat", condition: "used_fair", price: 90, notes: "Cloth, small tear on the base. Slides and reclines fine.", ai: true, sold: true },
    ],
  },
  {
    sellerSlug: "south-okanagan-salvage", year: 2014, make: "TOYOTA", displayMake: "Toyota", model: "Tacoma", trim: "SR5",
    engine: "4.0L V6", transmission: "5-speed automatic", body: "Pickup", odometerKm: 209_000, generation: [2005, 2015], photo: "tacoma-2014",
    listings: [
      { category: "Tailgate", condition: "used_good", price: 320, notes: "Silver, straight. Handle and cables work, no rust." },
      { category: "Differential", qualifier: "Rear", condition: "used_good", price: 520, notes: "3.73 ratio, quiet before removal. Sold with the axle shafts." },
      { category: "Headlight", qualifier: "Driver side", condition: "used_good", price: 140, notes: "Clear lens, no yellowing.", fit: [2012, 2015], ai: true },
      { category: "Engine", condition: "used_good", price: 2400, notes: "1GR-FE 4.0 V6, compression tested even across all cylinders. Runs, video available." },
    ],
  },
];

// Real part photos for the part types that have one (see ./photos.ts). Where two exist,
// listings alternate so a results page doesn't repeat an image. Any other part type
// shows the donor car.
const CATEGORY_PHOTOS: Partial<Record<PartCategory, SeedPhotoKey[]>> = {
  Headlight: ["headlight-1", "headlight-2"],
  "Tail Light": ["tail-light-1", "tail-light-2"],
  Battery: ["battery-1", "battery-2"],
  Turbocharger: ["turbo-1", "turbo-2"],
  Wheel: ["wheel-1", "wheel-2"],
  Alternator: ["alternator"],
  Differential: ["differential"],
  "Steering Wheel": ["steering-wheel"],
  "Infotainment System": ["head-unit"],
  "Instrument Cluster": ["cluster"],
  Tailgate: ["tailgate"],
  Engine: ["engine"],
};

export function categoryPhoto(category: PartCategory, index: number): SeedPhotoKey | null {
  const photos = CATEGORY_PHOTOS[category];
  return photos ? photos[index % photos.length] : null;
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
  return { next, pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] };
}

type Rng = ReturnType<typeof createRng>;

const VIN_CHARS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789"; // no I, O, Q

function fakeVin(rng: Rng): string {
  let vin = "";
  for (let i = 0; i < 17; i++) vin += rng.pick([...VIN_CHARS]);
  return vin;
}

function describe(listing: CatalogListing, vehicle: CatalogVehicle): string {
  const donor = `${vehicle.year} ${vehicle.displayMake} ${vehicle.model} ${vehicle.trim}`;
  const km = vehicle.odometerKm.toLocaleString("en-CA");
  return `${listing.notes}\n\nPulled from a ${donor} with ${km} km.`;
}

export function generateMarketplace(cities: CityCoordinates, seed = 37): SeedMarketplace {
  const rng = createRng(seed);
  const seenPerCategory = new Map<PartCategory, number>();
  const nextPhoto = (category: PartCategory) => {
    const index = seenPerCategory.get(category) ?? 0;
    seenPerCategory.set(category, index + 1);
    return categoryPhoto(category, index);
  };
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

    const listings = catalog.listings.map((listing): SeedListing => {
      const [fitYearMin, fitYearMax] = listing.fit ?? catalog.generation;
      return {
        category: listing.category,
        title: `${catalog.year} ${catalog.displayMake} ${catalog.model} ${listing.category}${listing.qualifier ? ` – ${listing.qualifier}` : ""}`,
        description: describe(listing, catalog),
        condition: listing.condition,
        priceCents: listing.price * 100,
        fitMake: catalog.make,
        fitModel: catalog.model,
        fitYearMin,
        fitYearMax,
        cityName: seller.cityName,
        lat,
        lng,
        status: listing.sold ? "sold" : "published",
        aiSuggested: listing.ai ?? false,
        photo: nextPhoto(listing.category),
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
      odometerKm: catalog.odometerKm,
      cityName: seller.cityName,
      photo: catalog.photo,
      listings,
    };
  });

  return { sellers, vehicles };
}

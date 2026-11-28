// The fixed part-category vocabulary from #12.
// Source of truth for the DB is supabase/migrations/20261128193000_seed_part_categories.sql;
// this list mirrors its names so the AI prompt and Zod schema can use them without a DB call.
// `categories.test.ts` fails if the two ever drift apart — update both together.

export const PART_CATEGORIES = [
  // Engine and cooling
  "Engine",
  "Cylinder Head",
  "Intake Manifold",
  "Exhaust Manifold",
  "Radiator",
  "Water Pump",
  "Turbocharger",
  "Fuel Pump",
  "Oil Pan",
  "Cooling Fan",
  // Transmission and drivetrain
  "Transmission",
  "Clutch",
  "Differential",
  "Drive Shaft",
  "CV Axle",
  // Electrical and lighting
  "Alternator",
  "Starter",
  "Battery",
  "Headlight",
  "Tail Light",
  "Fog Light",
  "Engine Control Module",
  "Wiring Harness",
  // Exterior and body
  "Hood",
  "Door",
  "Fender",
  "Bumper Cover",
  "Side Mirror",
  "Trunk Lid",
  "Tailgate",
  "Grille",
  "Windshield",
  "Window Glass",
  // Interior
  "Seat",
  "Steering Wheel",
  "Dashboard",
  "Instrument Cluster",
  "Infotainment System",
  "Centre Console",
  // Suspension and steering
  "Shock Absorber",
  "Strut",
  "Control Arm",
  "Steering Rack",
  "Coil Spring",
  // Brakes and wheels
  "Brake Caliper",
  "Brake Rotor",
  "Brake Pads",
  "Wheel",
  "Tire",
  "Wheel Hub",
] as const;

export type PartCategory = (typeof PART_CATEGORIES)[number];

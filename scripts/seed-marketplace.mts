// Load the #37 seed marketplace (src/lib/seed/marketplace.ts) into Supabase.
//
//   npm run seed:marketplace               # one-time load into the project in .env.local
//   npm run seed:marketplace -- --dry-run  # prints what it would write, touches nothing
//   npm run seed:marketplace -- --reset    # wipe the seed data and load it again
//
// Meant to run once per project: if seed listings already exist, a plain run does
// nothing, so conversations people started on them survive. --reset deletes the seed
// sellers' vehicles (cascading to their listings and any conversations on them) and
// inserts everything again. Real users' data is never touched.
//
// Writes go through RLS as each seed seller, exactly like the real sell flow: the secret
// key is only used for auth admin (find/create the account, set a throwaway password).
// The hosted project grants service_role no table privileges, so it couldn't write the
// tables directly anyway. --dry-run only reads public tables with the publishable key.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import {
  generateMarketplace,
  type CityCoordinates,
  type SeedSeller,
} from "../src/lib/seed/marketplace.ts";

const dryRun = process.argv.includes("--dry-run");
const reset = process.argv.includes("--reset");

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
if (!url || !publishableKey) {
  fail("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).");
}
if (!dryRun && !secretKey) fail("Set SUPABASE_SECRET_KEY (see .env.example).");

function client(key: string): SupabaseClient {
  return createClient(url!, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

const supabase = client(publishableKey);

async function loadReferenceData() {
  const [cities, categories] = await Promise.all([
    supabase.from("cities").select("id, name, lat, lng"),
    supabase.from("part_categories").select("id, name"),
  ]);
  if (cities.error) fail(`Reading cities: ${cities.error.message}`);
  if (categories.error) fail(`Reading part_categories: ${categories.error.message}`);

  return {
    cityIds: new Map(cities.data.map((c) => [c.name as string, c.id as string])),
    coordinates: Object.fromEntries(
      cities.data.map((c) => [c.name, { lat: c.lat, lng: c.lng }]),
    ) as CityCoordinates,
    categoryIds: new Map(categories.data.map((c) => [c.name as string, c.id as string])),
  };
}

async function findUserIdsByEmail(admin: SupabaseClient): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const perPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) fail(`Listing users: ${error.message}`);
    for (const user of data.users) if (user.email) ids.set(user.email.toLowerCase(), user.id);
    if (data.users.length < perPage) return ids;
  }
}

// Finds or creates the seed account, then returns a client signed in as it so every write
// is checked by RLS like a real seller's.
async function signInAsSeller(
  admin: SupabaseClient,
  seller: SeedSeller,
  existingId: string | undefined,
): Promise<{ id: string; created: boolean; db: SupabaseClient }> {
  // The password is never stored; a fresh one is set each run just to sign in.
  const password = randomBytes(24).toString("base64url");
  let id = existingId;
  if (id) {
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) fail(`Resetting password for ${seller.email}: ${error.message}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: seller.email,
      password,
      email_confirm: true,
      user_metadata: { display_name: seller.displayName },
    });
    if (error) fail(`Creating ${seller.email}: ${error.message}`);
    id = data.user.id;
  }

  const db = client(publishableKey!);
  const { error } = await db.auth.signInWithPassword({ email: seller.email, password });
  if (error) fail(`Signing in as ${seller.email}: ${error.message}`);
  return { id, created: !existingId, db };
}

async function main() {
  const { cityIds, coordinates, categoryIds } = await loadReferenceData();
  const { sellers, vehicles } = generateMarketplace(coordinates);
  const listings = vehicles.flatMap((v) => v.listings);

  const missingCategories = [...new Set(listings.map((l) => l.category))].filter(
    (name) => !categoryIds.has(name),
  );
  if (missingCategories.length > 0) {
    fail(`part_categories is missing: ${missingCategories.join(", ")}`);
  }

  console.log(`${dryRun ? "[dry run] Would seed" : "Seeding"} ${url}`);
  for (const seller of sellers) {
    const own = vehicles.filter((v) => v.sellerSlug === seller.slug);
    const count = own.reduce((sum, v) => sum + v.listings.length, 0);
    const kind = seller.isBusiness ? "yard   " : "private";
    console.log(
      `  ${kind}  ${seller.displayName.padEnd(26)} ${seller.cityName.padEnd(13)} ${own.length} vehicles, ${count} listings`,
    );
  }
  const sold = listings.filter((l) => l.status === "sold").length;
  const ai = listings.filter((l) => l.aiSuggested).length;
  console.log(
    `  total: ${sellers.length} sellers, ${vehicles.length} vehicles, ${listings.length} listings (${sold} sold, ${ai} AI-suggested)`,
  );

  if (dryRun) return;

  const admin = client(secretKey!);
  const existing = await findUserIdsByEmail(admin);

  const existingSeedIds = sellers
    .map((s) => existing.get(s.email.toLowerCase()))
    .filter((id): id is string => Boolean(id));
  if (existingSeedIds.length > 0 && !reset) {
    // Listings are publicly readable, so the anon client can tell if we've seeded before.
    const { count, error } = await supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .in("seller_id", existingSeedIds);
    if (error) fail(`Checking for existing seed listings: ${error.message}`);
    if ((count ?? 0) > 0) {
      console.log(
        `Already seeded (${count} seed listings found), nothing to do. ` +
          "Use --reset to wipe and reload (deletes conversations on seed listings).",
      );
      return;
    }
  }

  let createdCount = 0;
  let deletedCount = 0;

  for (const seller of sellers) {
    const { id: sellerId, created, db } = await signInAsSeller(
      admin,
      seller,
      existing.get(seller.email.toLowerCase()),
    );
    if (created) createdCount++;

    // The on_auth_user_created trigger made the profile row; fill in the rest.
    const { error: profileError } = await db
      .from("profiles")
      .update({
        display_name: seller.displayName,
        city_id: cityIds.get(seller.cityName)!,
        is_business: seller.isBusiness,
        business_name: seller.businessName,
      })
      .eq("id", sellerId);
    if (profileError) fail(`Updating profile for ${seller.email}: ${profileError.message}`);

    const { error: deleteError, count } = await db
      .from("vehicles")
      .delete({ count: "exact" })
      .eq("seller_id", sellerId);
    if (deleteError) fail(`Clearing old vehicles for ${seller.email}: ${deleteError.message}`);
    deletedCount += count ?? 0;

    for (const vehicle of vehicles.filter((v) => v.sellerSlug === seller.slug)) {
      const label = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
      const { data, error } = await db
        .from("vehicles")
        .insert({
          seller_id: sellerId,
          vin: vehicle.vin,
          year: vehicle.year,
          make: vehicle.make,
          model: vehicle.model,
          trim: vehicle.trim,
          engine: vehicle.engine,
          transmission: vehicle.transmission,
          body: vehicle.body,
          odometer_km: vehicle.odometerKm,
          city_id: cityIds.get(vehicle.cityName)!,
        })
        .select("id")
        .single();
      if (error) fail(`Inserting ${label}: ${error.message}`);

      const { error: listingsError } = await db.from("listings").insert(
        vehicle.listings.map((l) => ({
          vehicle_id: data.id,
          seller_id: sellerId,
          category_id: categoryIds.get(l.category)!,
          title: l.title,
          description: l.description,
          condition: l.condition,
          price_cents: l.priceCents,
          fit_make: l.fitMake,
          fit_model: l.fitModel,
          fit_year_min: l.fitYearMin,
          fit_year_max: l.fitYearMax,
          city_id: cityIds.get(l.cityName)!,
          lat: l.lat,
          lng: l.lng,
          status: l.status,
          ai_suggested: l.aiSuggested,
        })),
      );
      if (listingsError) fail(`Inserting listings for ${label}: ${listingsError.message}`);
    }

    await db.auth.signOut();
  }

  console.log(
    `✓ Done: ${createdCount} sellers created, ${sellers.length - createdCount} reused, ` +
      `${deletedCount} old seed vehicles replaced.`,
  );
}

await main();

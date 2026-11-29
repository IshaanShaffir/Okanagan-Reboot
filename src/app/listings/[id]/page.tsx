import { cache, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Building2, CalendarRange, Hash, Leaf, MapPin, User, Wrench } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, getSessionUser } from "@/lib/auth/session";
import {
  describeVehicle,
  distanceFromBuyer,
  formatDistanceKm,
  formatPriceCents,
  formatYearRange,
  isListingId,
  listingPoint,
  messageAction,
  type DonorVehicle,
} from "@/lib/listings/detail";
import { formatKg, hasImpact, toWeightKg } from "@/lib/impact/impact";
import { displayMake } from "@/lib/landing/landing";
import { AiNoticeBanner } from "@/components/ai-notice-banner";
import { ConditionBadge } from "@/components/condition-badge";
import { MessageSellerButton } from "@/components/message-seller-button";
import { VehicleCard } from "@/components/vehicle-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

// Public columns only: profiles hides phone/email at the column level (#17), so listing
// them here, or `*`, would fail with "permission denied".
const LISTING_COLUMNS = `
  id, seller_id, title, description, condition, price_cents, status, ai_suggested,
  fit_make, fit_model, fit_year_min, fit_year_max, oem_part_number,
  lat, lng, image_url, city_id, created_at,
  category:part_categories(name, avg_weight_kg),
  seller:profiles(display_name, is_business, business_name, city_id, created_at)
`;

type ListingRow = {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  condition: string;
  price_cents: number;
  status: string;
  ai_suggested: boolean;
  fit_make: string | null;
  fit_model: string | null;
  fit_year_min: number | null;
  fit_year_max: number | null;
  oem_part_number: string | null;
  lat: number | null;
  lng: number | null;
  image_url: string | null;
  city_id: string | null;
  created_at: string;
  category: { name: string; avg_weight_kg: number | string | null } | null;
  seller: {
    display_name: string | null;
    is_business: boolean;
    business_name: string | null;
    city_id: string | null;
    created_at: string;
  } | null;
};

// Shared by generateMetadata and the page so a render makes one listing query.
const getListing = cache(async (id: string) => {
  if (!isListingId(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("id", id)
    .maybeSingle<ListingRow>();
  if (error) throw new Error(`Failed to load listing ${id}: ${error.message}`);
  return data;
});

export async function generateMetadata(props: PageProps<"/listings/[id]">): Promise<Metadata> {
  await connection();
  const { id } = await props.params;
  const listing = await getListing(id);
  return { title: listing ? `${listing.title} · PartCycle` : "Listing not found · PartCycle" };
}

async function ListingDetail({ params }: { params: Promise<{ id: string }> }) {
  // Per-request page (session, live listing); the Supabase client reads the clock,
  // which cacheComponents only allows once the render is marked dynamic.
  await connection();
  const { id } = await params;
  const listing = await getListing(id);
  if (!listing) notFound();

  const supabase = await createClient();
  const [user, profile, { data: vehicleRows }, { data: cities }] = await Promise.all([
    getSessionUser(),
    getCurrentProfile(),
    supabase.rpc("get_listing_vehicle", { p_listing_id: listing.id }),
    supabase.from("cities").select("id, name, lat, lng"),
  ]);

  const action = messageAction(listing, user?.id ?? null);
  // RLS only returns conversations the viewer is part of, so this is just "have I
  // already messaged about this?" for a signed-in buyer.
  const { data: existingConversation } =
    action.kind === "message" && user
      ? await supabase
          .from("conversations")
          .select("id")
          .eq("listing_id", listing.id)
          .eq("buyer_id", user.id)
          .maybeSingle<{ id: string }>()
      : { data: null };

  const vehicle = ((vehicleRows as DonorVehicle[] | null) ?? [])[0] ?? null;
  const cityById = new Map((cities ?? []).map((city) => [city.id, city]));
  const listingCity = listing.city_id ? cityById.get(listing.city_id) ?? null : null;
  const buyerCity = profile?.city_id ? cityById.get(profile.city_id) ?? null : null;
  const sellerCity = listing.seller?.city_id ? cityById.get(listing.seller.city_id) ?? null : null;

  const km = distanceFromBuyer(listingPoint(listing, listingCity), buyerCity);
  const fitYears = formatYearRange(listing.fit_year_min, listing.fit_year_max);
  const fitVehicle = [listing.fit_make, listing.fit_model].filter(Boolean).join(" ");
  const donorTitle = vehicle ? describeVehicle(vehicle) : null;
  // "Browse every part for this make and model": the search without a part or year.
  const browseAll =
    listing.fit_make && listing.fit_model
      ? {
          label: `${displayMake(listing.fit_make)} ${listing.fit_model}`,
          href: `/search?${new URLSearchParams({ make: listing.fit_make, model: listing.fit_model })}`,
        }
      : null;
  const vehiclePhotos = vehicle?.photo_urls ?? [];
  const heroPhoto = listing.image_url ?? vehiclePhotos[0] ?? null;
  const weightKg = toWeightKg(listing.category?.avg_weight_kg);
  const heroIsVehicle = !listing.image_url && Boolean(heroPhoto);
  const seller = listing.seller;
  const sellerName =
    (seller?.is_business && seller.business_name) || seller?.display_name || "PartCycle seller";
  const memberSince = seller
    ? new Date(seller.created_at).toLocaleDateString("en-CA", { month: "long", year: "numeric" })
    : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="animate-fade-up space-y-6">
        <div className="space-y-2">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border bg-muted">
            {heroPhoto ? (
              <img src={heroPhoto} alt={listing.title} className="size-full object-cover" />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                <Wrench className="size-10" aria-hidden="true" />
                <span className="text-sm">No part photo yet. Ask the seller for one.</span>
              </div>
            )}
            {listing.status === "sold" && (
              <Badge variant="secondary" className="absolute top-3 left-3 shadow-xs">
                Sold
              </Badge>
            )}
          </div>
          {heroIsVehicle && (
            <p className="text-xs text-muted-foreground">
              Photo of the vehicle this part came from, not the part itself.
            </p>
          )}
          {vehiclePhotos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {vehiclePhotos.map((url, index) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="size-20 shrink-0 overflow-hidden rounded-md border bg-muted"
                >
                  <img src={url} alt={`Vehicle photo ${index + 1}`} className="size-full object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>

        {listing.description && (
          <section className="space-y-2">
            <h2 className="font-heading text-lg font-semibold">About this part</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {listing.description}
            </p>
          </section>
        )}

        {browseAll && (
          <Link
            href={browseAll.href}
            className="sweep group flex items-center justify-between gap-4 border border-foreground/10 px-4 py-4"
          >
            <span>
              <span className="block font-mono text-[11px] tracking-[0.1em] text-muted-foreground uppercase group-hover:text-current">
                Same vehicle
              </span>
              <span className="mt-1 block font-medium">Browse every part for a {browseAll.label}</span>
            </span>
            <span className="text-xl transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
          </Link>
        )}

        <section className="space-y-3">
          <h2 className="font-heading text-lg font-semibold">Removed from</h2>
          {vehicle && donorTitle ? (
            <VehicleCard
              vehicle={{
                year: vehicle.year,
                make: vehicle.make,
                model: vehicle.model,
                trim: vehicle.trim,
                engine: vehicle.engine,
                transmission: vehicle.transmission,
                body: vehicle.body,
                odometerKm: vehicle.odometer_km,
                cityName: listingCity?.name ?? null,
                photoUrl: vehiclePhotos[0] ?? null,
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              The seller didn&apos;t record the donor vehicle. Ask them what it came off.
            </p>
          )}
        </section>
      </div>

      <aside className="animate-fade-up space-y-4 [animation-delay:80ms] lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <ConditionBadge condition={listing.condition} />
                {listing.category && (
                  <Badge variant="outline" className="font-normal">
                    {listing.category.name}
                  </Badge>
                )}
              </div>
              <h1 className="font-heading tracking-tight text-2xl font-semibold leading-tight">{listing.title}</h1>
              <p className="font-heading tracking-tight text-3xl font-semibold text-primary">
                {formatPriceCents(listing.price_cents)}
              </p>
            </div>

            <dl className="space-y-2.5 border-t pt-4 text-sm">
              <div className="flex items-start gap-2.5">
                <CalendarRange className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="sr-only">Likely fits</dt>
                  <dd>
                    {fitYears || fitVehicle ? (
                      <>
                        Likely fits <span className="font-medium">{[fitYears, fitVehicle].filter(Boolean).join(" ")}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Fitment not specified</span>
                    )}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Hash className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="sr-only">OEM part number</dt>
                  <dd>
                    {listing.oem_part_number ? (
                      <>
                        OEM # <span className="font-mono font-medium">{listing.oem_part_number}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">No OEM part number listed</span>
                    )}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="sr-only">Location</dt>
                  <dd>
                    {listingCity?.name ?? "Okanagan"}
                    {km != null ? (
                      <span className="text-muted-foreground">
                        {" "}· about {formatDistanceKm(km)} from {buyerCity?.name}
                      </span>
                    ) : !user ? (
                      <span className="text-muted-foreground"> · sign in to see the distance from you</span>
                    ) : !profile?.city_id ? (
                      <span className="text-muted-foreground">
                        {" "}·{" "}
                        <Link href="/profile" className="underline underline-offset-2">
                          set your city
                        </Link>{" "}
                        to see the distance
                      </span>
                    ) : null}
                  </dd>
                </div>
              </div>
              {weightKg !== null && hasImpact(weightKg) && (
                <div className="flex items-start gap-2.5">
                  <Leaf className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <dt className="sr-only">Environmental impact</dt>
                    <dd>
                      {listing.status === "sold" ? "Kept " : "Buying it used keeps "}
                      <span className="font-medium text-primary">{formatKg(weightKg)}</span> out of the
                      scrapyard
                    </dd>
                  </div>
                </div>
              )}
            </dl>

            <MessageSellerButton
              action={action}
              listingId={listing.id}
              listingTitle={listing.title}
              conversationId={existingConversation?.id ?? null}
            />
            <p className="text-center text-xs text-muted-foreground">
              No payments or shipping on PartCycle. Agree on a price and pickup in messages.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="eyebrow text-muted-foreground">Seller</p>
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                {seller?.is_business ? (
                  <Building2 className="size-5" aria-hidden="true" />
                ) : (
                  <User className="size-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-heading font-semibold">{sellerName}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    seller?.is_business ? "Salvage yard / business" : "Private seller",
                    sellerCity?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>
            {memberSince && (
              <p className="text-xs text-muted-foreground">On PartCycle since {memberSince}</p>
            )}
          </CardContent>
        </Card>

        {listing.ai_suggested ? (
          <AiNoticeBanner
            variant="compact"
            description="This part came from an AI-suggested parts list for the donor vehicle. Fit years and price are estimates. Confirm the part number and fitment with the seller before you buy."
          />
        ) : (
          <div role="note" className="rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Check fitment.</span> Fit years are the
            seller&apos;s best guess. Match the OEM part number or compare photos before you buy.
          </div>
        )}
      </aside>
    </div>
  );
}

function ListingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4">
        <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-muted" />
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="space-y-4">
        <div className="h-72 animate-pulse rounded-xl bg-muted" />
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}

export default function ListingPage(props: PageProps<"/listings/[id]">) {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
      <Link
        href="/search"
        className="group mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
        Back to search
      </Link>
      <Suspense fallback={<ListingSkeleton />}>
        <ListingDetail params={props.params} />
      </Suspense>
    </div>
  );
}

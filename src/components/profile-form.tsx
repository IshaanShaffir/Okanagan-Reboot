"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Building2, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { CityOption, UserProfile } from "@/lib/profile";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const profileSchema = z
  .object({
    display_name: z.string().trim().min(1, "Display name is required").max(80),
    city_id: z.string().uuid("Please select your city"),
    phone: z
      .string()
      .trim()
      .max(30, "Phone number is too long")
      .optional()
      .or(z.literal("")),
    is_business: z.boolean(),
    business_name: z
      .string()
      .trim()
      .max(100, "Business name is too long")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => !data.is_business || Boolean(data.business_name?.trim()),
    {
      message: "Business name is required for commercial / salvage accounts",
      path: ["business_name"],
    }
  );

interface ProfileFormProps {
  profile: UserProfile;
  /** Current sign-in email from Supabase Auth (the profiles copy can go stale). */
  email: string | null;
  cities: CityOption[];
  isOnboarding?: boolean;
}

export function ProfileForm({
  profile,
  email,
  cities,
  isOnboarding = false,
}: ProfileFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = React.useState(
    profile.display_name ?? ""
  );
  const [cityId, setCityId] = React.useState(profile.city_id ?? "");
  const [phone, setPhone] = React.useState(profile.phone ?? "");
  const [isBusiness, setIsBusiness] = React.useState(profile.is_business);
  const [businessName, setBusinessName] = React.useState(
    profile.business_name ?? ""
  );
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = profileSchema.safeParse({
      display_name: displayName,
      city_id: cityId,
      phone,
      is_business: isBusiness,
      business_name: businessName,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your inputs.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          display_name: parsed.data.display_name,
          city_id: parsed.data.city_id,
          phone: parsed.data.phone || null,
          is_business: parsed.data.is_business,
          business_name: parsed.data.is_business
            ? parsed.data.business_name || null
            : null,
        })
        .eq("id", profile.id);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      toast.success("Profile saved");
      router.refresh();
    } catch (err) {
      // Network failures etc. throw instead of returning `error`.
      console.error("Profile save failed", err);
      setError("Couldn't save your profile. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="font-heading tracking-tight text-2xl font-semibold">
            {isOnboarding ? "Complete your profile" : "Your profile"}
          </CardTitle>
          {!isOnboarding && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Profile complete
            </span>
          )}
        </div>
        <CardDescription>
          {isOnboarding
            ? "Add your Okanagan city and contact details so buyers and sellers know where parts are located."
            : "Manage how you appear on listings and in buyer/seller conversations."}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <Input
              id="email"
              type="email"
              value={email ?? ""}
              disabled
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">
              Private — never shown to other users.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="displayName" className="text-sm font-medium">
              Display name <span className="text-destructive">*</span>
            </label>
            <Input
              id="displayName"
              type="text"
              required
              placeholder="Alex Rivera"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="city" className="text-sm font-medium">
              City <span className="text-destructive">*</span>
            </label>
            <Select
              value={cityId}
              onValueChange={setCityId}
              disabled={saving}
            >
              <SelectTrigger id="city" className="w-full">
                <SelectValue placeholder="Select your Okanagan city" />
              </SelectTrigger>
              <SelectContent>
                {cities.map((city) => (
                  <SelectItem key={city.id} value={city.id}>
                    {city.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Used as the default location and distance baseline for your parts.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="phone" className="text-sm font-medium">
              Phone number{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="phone"
              type="tel"
              autoComplete="tel"
              placeholder="(250) 555-0199"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={saving}
            />
            <p className="text-xs text-muted-foreground">
              Private — hidden from public listings.
            </p>
          </div>

          <div className="rounded-lg border p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={isBusiness}
                onChange={(e) => setIsBusiness(e.target.checked)}
                disabled={saving}
                className="mt-1 size-4 rounded border-input accent-primary"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Building2 className="size-4 text-primary" aria-hidden="true" />
                  <span>Business / salvage yard account</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Check this if you represent an auto recycler, repair shop, or commercial parts seller.
                </p>
              </div>
            </label>

            {isBusiness && (
              <div className="mt-3 space-y-1.5 border-t pt-3">
                <label htmlFor="businessName" className="text-sm font-medium">
                  Business name <span className="text-destructive">*</span>
                </label>
                <Input
                  id="businessName"
                  type="text"
                  required={isBusiness}
                  placeholder="Okanagan Auto Salvage Ltd."
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  disabled={saving}
                />
              </div>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {saving ? "Saving..." : "Save profile"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

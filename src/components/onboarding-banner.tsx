import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";
import { getCurrentProfile, getSessionUser } from "@/lib/auth/session";
import { isProfileIncomplete } from "@/lib/profile";
import { Button } from "@/components/ui/button";

async function OnboardingBannerInner() {
  await connection();

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return null;
  }

  const user = await getSessionUser();
  if (!user) return null;

  const profile = await getCurrentProfile();
  if (!isProfileIncomplete(profile)) return null;

  return (
    <div className="border-b border-primary/20 bg-primary/5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
        <div className="flex items-center gap-2 text-foreground">
          <AlertCircle
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span>
            Finish setting up your profile (add your Okanagan city) so buyers and sellers can see your location.
          </span>
        </div>
        <Button asChild size="sm" variant="outline" className="h-7 gap-1 text-xs">
          <Link href="/profile">
            Complete profile
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function OnboardingBanner() {
  return (
    <Suspense fallback={null}>
      <OnboardingBannerInner />
    </Suspense>
  );
}

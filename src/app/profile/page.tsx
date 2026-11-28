import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isProfileIncomplete } from "@/lib/profile";
import { getCurrentProfile, getSessionUser } from "@/lib/auth/session";
import { ProfileForm } from "@/components/profile-form";

async function ProfileContent() {
  await connection();
  const user = await getSessionUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const supabase = await createClient();
  const [profile, { data: cities, error: citiesError }] = await Promise.all([
    getCurrentProfile(),
    supabase.from("cities").select("id, name").order("name"),
  ]);

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Could not load your profile. Please sign out and sign back in, or contact support.
      </div>
    );
  }

  if (citiesError || !cities || cities.length === 0) {
    if (citiesError) console.error("Failed to load cities", citiesError);
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Couldn&apos;t load the list of Okanagan cities, which you need to complete your
        profile. Please refresh the page to try again.
      </div>
    );
  }

  return (
    <ProfileForm
      profile={profile}
      email={user.email ?? profile.email}
      cities={cities}
      isOnboarding={isProfileIncomplete(profile)}
    />
  );
}

export default function ProfilePage() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <Suspense
        fallback={
          <div className="mx-auto h-96 w-full max-w-xl animate-pulse rounded-xl border bg-muted/40" />
        }
      >
        <ProfileContent />
      </Suspense>
    </div>
  );
}

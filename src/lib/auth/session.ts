import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/profile";

// Per-request memoised auth lookups. The header, onboarding banner and pages all
// need the current user/profile; React's cache() makes them share one Supabase
// call per server render instead of each making their own.

export const getSessionUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getCurrentProfile = cache(async () => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  return getMyProfile(supabase);
});

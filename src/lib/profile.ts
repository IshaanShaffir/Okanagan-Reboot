import type { SupabaseClient } from "@supabase/supabase-js";

export interface UserProfile {
  id: string;
  display_name: string | null;
  city_id: string | null;
  phone: string | null;
  email: string | null;
  is_business: boolean;
  business_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CityOption {
  id: string;
  name: string;
}

export async function getMyProfile(
  supabase: SupabaseClient
): Promise<UserProfile | null> {
  const { data, error } = await supabase.rpc("get_my_profile");
  if (error || !data || data.length === 0) {
    return null;
  }
  return data[0] as UserProfile;
}

export function isProfileIncomplete(profile: UserProfile | null): boolean {
  if (!profile) return true;
  if (!profile.display_name?.trim()) return true;
  if (!profile.city_id) return true;
  if (profile.is_business && !profile.business_name?.trim()) return true;
  return false;
}

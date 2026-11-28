import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase client using the SECRET key. It bypasses row-level security, so:
//   - server code only (the `server-only` import breaks the build if a client
//     component ever imports this file)
//   - only for system data no user should write directly, e.g. `ai_cache`
//   - never for reading/writing user data on a user's behalf; use
//     `@/lib/supabase/server` for that so RLS still applies
//
// Needs SUPABASE_SECRET_KEY (Supabase → Project Settings → API Keys → Secret keys).

let adminClient: SupabaseClient | null = null;

export function createAdminClient(): SupabaseClient {
  if (adminClient) return adminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set");
  }

  adminClient = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return adminClient;
}

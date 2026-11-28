import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getMyProfile, isProfileIncomplete, type UserProfile } from "./profile";

const complete: UserProfile = {
  id: "a0000000-0000-0000-0000-000000000001",
  display_name: "Alex Rivera",
  city_id: "c0000000-0000-0000-0000-000000000001",
  phone: null,
  email: "alex@example.com",
  is_business: false,
  business_name: null,
  created_at: "2026-11-28T12:00:00.000Z",
  updated_at: "2026-11-28T12:00:00.000Z",
};

describe("isProfileIncomplete", () => {
  it("treats a missing profile as incomplete", () => {
    expect(isProfileIncomplete(null)).toBe(true);
  });

  it("accepts a complete private-seller profile (phone is optional)", () => {
    expect(isProfileIncomplete(complete)).toBe(false);
  });

  it("requires a display name", () => {
    expect(isProfileIncomplete({ ...complete, display_name: null })).toBe(true);
  });

  it("treats a whitespace-only display name as missing", () => {
    expect(isProfileIncomplete({ ...complete, display_name: "   " })).toBe(true);
  });

  it("requires a city", () => {
    expect(isProfileIncomplete({ ...complete, city_id: null })).toBe(true);
  });

  it("requires a business name for business accounts", () => {
    expect(
      isProfileIncomplete({ ...complete, is_business: true, business_name: null })
    ).toBe(true);
    expect(
      isProfileIncomplete({ ...complete, is_business: true, business_name: "  " })
    ).toBe(true);
  });

  it("accepts a complete business profile", () => {
    expect(
      isProfileIncomplete({
        ...complete,
        is_business: true,
        business_name: "Okanagan Auto Salvage Ltd.",
      })
    ).toBe(false);
  });

  it("ignores a leftover business name on a private account", () => {
    expect(
      isProfileIncomplete({ ...complete, is_business: false, business_name: "Old Shop" })
    ).toBe(false);
  });
});

describe("getMyProfile", () => {
  function fakeClient(result: { data: unknown; error: unknown }) {
    return { rpc: vi.fn().mockResolvedValue(result) } as unknown as SupabaseClient;
  }

  it("returns the caller's row from get_my_profile", async () => {
    const client = fakeClient({ data: [complete], error: null });
    await expect(getMyProfile(client)).resolves.toEqual(complete);
    expect(client.rpc).toHaveBeenCalledWith("get_my_profile");
  });

  it("returns null on an RPC error or an empty result", async () => {
    await expect(
      getMyProfile(fakeClient({ data: null, error: { message: "permission denied" } }))
    ).resolves.toBeNull();
    await expect(getMyProfile(fakeClient({ data: [], error: null }))).resolves.toBeNull();
  });
});

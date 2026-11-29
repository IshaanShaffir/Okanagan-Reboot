"use server";

import { createClient } from "@/lib/supabase/server";
import {
  createSupabaseMessagingStore,
  startConversation,
  type StartConversationResult,
} from "./start-conversation";

export type SendMessageState = StartConversationResult | null;

// Reachable by direct POST, so it authenticates itself; RLS (#31) backs every write.
export async function sendListingMessage(
  _previous: SendMessageState,
  formData: FormData
): Promise<SendMessageState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  try {
    return await startConversation(createSupabaseMessagingStore(supabase), user?.id ?? null, {
      listingId: formData.get("listingId"),
      body: formData.get("body"),
    });
  } catch (error) {
    console.error("sendListingMessage failed", error);
    return { ok: false, error: "Couldn't send your message. Please try again." };
  }
}

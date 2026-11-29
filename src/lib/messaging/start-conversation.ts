// Start (or continue) a buyer's conversation about a listing and send a message (#32).
//
// The rules here mirror the RLS from #31, which is the real security boundary: only a
// signed-in buyer, only on a published listing, never with yourself, one conversation
// per listing + buyer. Checking them here first turns what would be opaque database
// errors into messages the buyer can act on.
//
// Storage sits behind `MessagingStore` so the logic is unit tested without a database;
// `createSupabaseMessagingStore` is the real implementation.

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_MESSAGE_LENGTH = 2000;

export const StartConversationSchema = z.object({
  listingId: z.guid({ error: "That listing link isn't valid." }),
  body: z
    .string()
    .trim()
    .min(1, { error: "Write a message first." })
    .max(MAX_MESSAGE_LENGTH, { error: `Keep it under ${MAX_MESSAGE_LENGTH} characters.` }),
});

export interface StoreListing {
  id: string;
  seller_id: string;
  status: string;
}

export interface MessagingStore {
  getListing(listingId: string): Promise<StoreListing | null>;
  findConversation(listingId: string, buyerId: string): Promise<string | null>;
  /** Returns the new id, or null if one already exists for this listing + buyer (a race). */
  createConversation(listingId: string, buyerId: string, sellerId: string): Promise<string | null>;
  sendMessage(conversationId: string, senderId: string, body: string): Promise<void>;
}

export type StartConversationResult =
  | { ok: true; conversationId: string; startedNew: boolean }
  | { ok: false; error: string };

export async function startConversation(
  store: MessagingStore,
  buyerId: string | null,
  input: { listingId: unknown; body: unknown }
): Promise<StartConversationResult> {
  if (!buyerId) return { ok: false, error: "Sign in to message the seller." };

  const parsed = StartConversationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid message." };
  }
  const { listingId, body } = parsed.data;

  const listing = await store.getListing(listingId);
  if (!listing) return { ok: false, error: "This listing is no longer available." };
  if (listing.seller_id === buyerId) {
    return { ok: false, error: "This is your own listing, so there's no one to message." };
  }

  let conversationId = await store.findConversation(listingId, buyerId);
  const startedNew = !conversationId;

  if (!conversationId) {
    // Only published listings take new conversations; an existing thread on a
    // since-sold part can still carry on.
    if (listing.status !== "published") {
      return { ok: false, error: "This part has sold, so the seller isn't taking new messages about it." };
    }
    conversationId =
      (await store.createConversation(listingId, buyerId, listing.seller_id)) ??
      (await store.findConversation(listingId, buyerId));
    if (!conversationId) throw new Error("Conversation vanished after a duplicate insert");
  }

  await store.sendMessage(conversationId, buyerId, body);
  return { ok: true, conversationId, startedNew };
}

const UNIQUE_VIOLATION = "23505";

export function createSupabaseMessagingStore(supabase: SupabaseClient): MessagingStore {
  return {
    async getListing(listingId) {
      const { data, error } = await supabase
        .from("listings")
        .select("id, seller_id, status")
        .eq("id", listingId)
        .maybeSingle<StoreListing>();
      if (error) throw new Error(`Failed to load listing: ${error.message}`);
      return data;
    },

    async findConversation(listingId, buyerId) {
      const { data, error } = await supabase
        .from("conversations")
        .select("id")
        .eq("listing_id", listingId)
        .eq("buyer_id", buyerId)
        .maybeSingle<{ id: string }>();
      if (error) throw new Error(`Failed to look up conversation: ${error.message}`);
      return data?.id ?? null;
    },

    async createConversation(listingId, buyerId, sellerId) {
      const { data, error } = await supabase
        .from("conversations")
        .insert({ listing_id: listingId, buyer_id: buyerId, seller_id: sellerId })
        .select("id")
        .single<{ id: string }>();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Failed to start conversation: ${error.message}`);
      return data.id;
    },

    async sendMessage(conversationId, senderId, body) {
      const { error } = await supabase
        .from("messages")
        .insert({ conversation_id: conversationId, sender_id: senderId, body });
      if (error) throw new Error(`Failed to send message: ${error.message}`);
    },
  };
}

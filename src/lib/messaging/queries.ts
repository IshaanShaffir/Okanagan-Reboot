import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConversationRow, MessageRow } from "./inbox";

// RLS (#31) only ever returns conversations and messages the signed-in user is part
// of, so none of these need (or could use) an extra "is it mine" filter for safety.

// Public profile columns only: phone/email are column-restricted (#17).
const PROFILE = "display_name, is_business, business_name";
const CONVERSATION_COLUMNS = `
  id, buyer_id, seller_id, created_at,
  listing:listings(id, title, image_url, price_cents, status),
  buyer:profiles!conversations_buyer_id_fkey(${PROFILE}),
  seller:profiles!conversations_seller_id_fkey(${PROFILE})
`;
const MESSAGE_COLUMNS = "id, conversation_id, sender_id, body, created_at, read_at";

export async function getConversations(supabase: SupabaseClient): Promise<ConversationRow[]> {
  const { data, error } = await supabase
    .from("conversations")
    .select(CONVERSATION_COLUMNS)
    .returns<ConversationRow[]>();
  if (error) throw new Error(`Failed to load conversations: ${error.message}`);
  return data ?? [];
}

/** Every message across the given conversations, oldest first. */
export async function getMessages(supabase: SupabaseClient, conversationIds: string[]): Promise<MessageRow[]> {
  if (conversationIds.length === 0) return [];
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .in("conversation_id", conversationIds)
    .order("created_at", { ascending: true })
    .returns<MessageRow[]>();
  if (error) throw new Error(`Failed to load messages: ${error.message}`);
  return data ?? [];
}

export async function getConversation(supabase: SupabaseClient, id: string): Promise<ConversationRow | null> {
  const { data, error } = await supabase
    .from("conversations")
    .select(CONVERSATION_COLUMNS)
    .eq("id", id)
    .maybeSingle<ConversationRow>();
  if (error) throw new Error(`Failed to load conversation: ${error.message}`);
  return data;
}

/** Messages the user has received and not yet read, across all conversations. */
export async function getUnreadCount(supabase: SupabaseClient, userId: string): Promise<number> {
  const { count, error } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .is("read_at", null)
    .neq("sender_id", userId);
  if (error) throw new Error(`Failed to count unread messages: ${error.message}`);
  return count ?? 0;
}

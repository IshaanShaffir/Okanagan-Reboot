"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  createSupabaseMessagingStore,
  MAX_MESSAGE_LENGTH,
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

const ReplySchema = z.object({
  conversationId: z.guid({ error: "That conversation link isn't valid." }),
  body: z
    .string()
    .trim()
    .min(1, { error: "Write a message first." })
    .max(MAX_MESSAGE_LENGTH, { error: `Keep it under ${MAX_MESSAGE_LENGTH} characters.` }),
});

export type ReplyState = { ok: true } | { ok: false; error: string } | null;

/** Reply in a thread (#33). RLS only lets participants post, as themselves. */
export async function sendReply(_previous: ReplyState, formData: FormData): Promise<ReplyState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to reply." };

  const parsed = ReplySchema.safeParse({
    conversationId: formData.get("conversationId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid message." };
  }

  const { error } = await supabase.from("messages").insert({
    conversation_id: parsed.data.conversationId,
    sender_id: user.id,
    body: parsed.data.body,
  });
  if (error) {
    console.error("sendReply failed", error);
    return {
      ok: false,
      error: error.code === "42501" ? "You can't reply to this conversation." : "Couldn't send your reply. Please try again.",
    };
  }

  refresh();
  return { ok: true };
}

/** Mark everything the viewer received in a conversation as read (#33). */
export async function markConversationRead(conversationId: string): Promise<void> {
  if (!z.guid().safeParse(conversationId).success) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  // RLS limits this to the recipient's own conversations and only the read_at column.
  const { error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", user.id)
    .is("read_at", null);
  if (error) {
    console.error("markConversationRead failed", error);
    return;
  }

  // Re-render the page and the header so the unread badge drops.
  refresh();
}

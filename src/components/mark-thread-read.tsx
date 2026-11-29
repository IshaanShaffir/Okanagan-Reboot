"use client";

import { useEffect } from "react";
import { markConversationRead } from "@/lib/messaging/actions";

/**
 * Marks a thread's incoming messages read once it's actually on screen. Done from the
 * client rather than during the server render so a prefetch of the page doesn't count
 * as "viewed". Renders nothing.
 */
export function MarkThreadRead({ conversationId, unread }: { conversationId: string; unread: number }) {
  useEffect(() => {
    if (unread > 0) void markConversationRead(conversationId);
  }, [conversationId, unread]);
  return null;
}

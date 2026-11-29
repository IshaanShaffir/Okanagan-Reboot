"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Coalesce bursts (a reply plus its read receipt) into one refresh.
const REFRESH_DEBOUNCE_MS = 250;

export interface RealtimeMessagesProps {
  /** Only listen to one thread; omit to hear every conversation the user is in (inbox). */
  conversationId?: string;
}

/**
 * Live messaging (#34). Subscribes to `messages` changes over Supabase Realtime and
 * re-renders the server components on any change, so the thread, inbox previews,
 * unread counts, the nav badge and "Seen" all stay in sync from one source of truth.
 * Realtime applies the messages RLS per subscriber: you only hear your own
 * conversations. Renders nothing.
 */
export function RealtimeMessages({ conversationId }: RealtimeMessagesProps) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let connectedOnce = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), REFRESH_DEBOUNCE_MS);
    };

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    // Hand Realtime the user's token before joining. Otherwise the channel can join
    // as anon, and RLS then (correctly) filters out every event.
    void supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (cancelled) return;
      if (session) await supabase.realtime.setAuth(session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel(
          conversationId ? `messages:${conversationId}` : "messages:inbox",
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "messages",
            ...(conversationId
              ? { filter: `conversation_id=eq.${conversationId}` }
              : {}),
          },
          refresh,
        )
        .subscribe((status) => {
          if (status !== "SUBSCRIBED") return;
          // After a dropped connection (laptop sleep, wifi blip), catch up on anything missed.
          if (connectedOnce) refresh();
          connectedOnce = true;
        });
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [conversationId, router]);

  return null;
}

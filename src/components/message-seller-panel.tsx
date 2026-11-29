"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MessageCircle, Send } from "lucide-react";
import { sendListingMessage, type SendMessageState } from "@/lib/messaging/actions";
import { MAX_MESSAGE_LENGTH } from "@/lib/messaging/start-conversation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export interface MessageSellerPanelProps {
  listingId: string;
  listingTitle: string;
  /** The buyer's existing conversation about this listing, if any. */
  conversationId: string | null;
}

export function MessageSellerPanel({ listingId, listingTitle, conversationId }: MessageSellerPanelProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<SendMessageState, FormData>(sendListingMessage, null);
  // Each successful send gets a fresh form (so the textarea resets) keyed on the result.
  const [sentCount, setSentCount] = useState(0);
  const [lastSeen, setLastSeen] = useState<SendMessageState>(null);
  if (state !== lastSeen) {
    setLastSeen(state);
    if (state?.ok) {
      setSentCount((count) => count + 1);
      setOpen(false);
    }
  }

  const sent = state?.ok === true;
  const hasConversation = Boolean(conversationId);
  const alreadyTalking = hasConversation || sent;
  const threadHref = `/inbox/${state?.ok ? state.conversationId : conversationId}`;

  if (!open) {
    return (
      <div className="space-y-2">
        {sent && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-primary/25 bg-primary/10 px-3 py-2 text-sm text-primary"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              Message sent.{" "}
              <Link href={threadHref} className="font-medium underline underline-offset-2">
                Open the conversation
              </Link>{" "}
              to see the seller&apos;s reply.
            </p>
          </div>
        )}
        <Button size="lg" className="w-full" variant={sent ? "outline" : "default"} onClick={() => setOpen(true)}>
          <MessageCircle aria-hidden="true" />
          {alreadyTalking ? "Send the seller another message" : "Message seller"}
        </Button>
        {hasConversation && !sent && (
          <p className="text-center text-xs text-muted-foreground">
            You&apos;ve already messaged this seller.{" "}
            <Link href={threadHref} className="underline underline-offset-2">
              See the conversation
            </Link>
          </p>
        )}
      </div>
    );
  }

  return (
    <form key={sentCount} action={formAction} className="space-y-2">
      <input type="hidden" name="listingId" value={listingId} />
      <label htmlFor="message-body" className="text-sm font-medium">
        Message the seller
      </label>
      <Textarea
        id="message-body"
        name="body"
        rows={4}
        required
        maxLength={MAX_MESSAGE_LENGTH}
        autoFocus
        defaultValue={alreadyTalking ? "" : `Hi! Is the ${listingTitle} still available?`}
        aria-invalid={state?.ok === false || undefined}
        aria-describedby={state?.ok === false ? "message-error" : undefined}
      />
      {state?.ok === false && (
        <p id="message-error" role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          {pending ? "Sending…" : "Send"}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Don&apos;t share payment details. Agree on a price and meet somewhere public for pickup.
      </p>
    </form>
  );
}

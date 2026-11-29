"use client";

import { useActionState, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { sendReply, type ReplyState } from "@/lib/messaging/actions";
import { MAX_MESSAGE_LENGTH } from "@/lib/messaging/start-conversation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function ThreadReplyForm({ conversationId }: { conversationId: string }) {
  const [state, formAction, pending] = useActionState<ReplyState, FormData>(sendReply, null);
  const formRef = useRef<HTMLFormElement>(null);
  // A fresh form after each successful send clears the textarea.
  const [sentCount, setSentCount] = useState(0);
  const [lastSeen, setLastSeen] = useState<ReplyState>(null);
  if (state !== lastSeen) {
    setLastSeen(state);
    if (state?.ok) setSentCount((count) => count + 1);
  }

  return (
    <form key={sentCount} ref={formRef} action={formAction} className="space-y-2">
      <input type="hidden" name="conversationId" value={conversationId} />
      <label htmlFor="reply-body" className="sr-only">
        Your reply
      </label>
      <div className="flex items-end gap-2">
        <Textarea
          id="reply-body"
          name="body"
          rows={2}
          required
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder="Write a reply…"
          className="max-h-40 flex-1"
          aria-invalid={state?.ok === false || undefined}
          aria-describedby={state?.ok === false ? "reply-error" : undefined}
          onKeyDown={(event) => {
            // Enter sends, Shift+Enter adds a line.
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
        />
        <Button type="submit" size="lg" disabled={pending} aria-label="Send reply">
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          <span className="hidden sm:inline">{pending ? "Sending…" : "Send"}</span>
        </Button>
      </div>
      {state?.ok === false && (
        <p id="reply-error" role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}

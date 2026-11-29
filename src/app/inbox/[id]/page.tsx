import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Building2, User, Wrench } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import { getConversation, getMessages } from "@/lib/messaging/queries";
import { displayName, formatRelativeTime, isUnreadFor } from "@/lib/messaging/inbox";
import { formatPriceCents, isListingId } from "@/lib/listings/detail";
import { MarkThreadRead } from "@/components/mark-thread-read";
import { RealtimeMessages } from "@/components/realtime-messages";
import { ThreadReplyForm } from "@/components/thread-reply-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Conversation · PartCycle",
};

async function Thread({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/inbox/${id}`)}`);
  // Same UUID shape check as listing ids; RLS then hides conversations you're not in.
  if (!isListingId(id)) notFound();

  const supabase = await createClient();
  const conversation = await getConversation(supabase, id);
  if (!conversation) notFound();
  const messages = await getMessages(supabase, [conversation.id]);

  const buying = conversation.buyer_id === user.id;
  const other = buying ? conversation.seller : conversation.buyer;
  const otherName = displayName(other);
  const listing = conversation.listing;
  const unread = messages.filter((message) => isUnreadFor(message, user.id)).length;
  const lastMine = messages.findLast((message) => message.sender_id === user.id);
  const now = new Date();

  return (
    <div className="space-y-4">
      <MarkThreadRead conversationId={conversation.id} unread={unread} />
      <RealtimeMessages conversationId={conversation.id} />

      <Card className="py-3">
        <CardContent className="flex items-center gap-3 px-4">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
            {listing?.image_url ? (
              <img src={listing.image_url} alt="" className="size-full object-cover" />
            ) : (
              <Wrench className="size-5 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {listing ? (
              <Link
                href={`/listings/${listing.id}`}
                className="line-clamp-1 font-heading font-semibold hover:text-primary"
              >
                {listing.title}
              </Link>
            ) : (
              <p className="font-heading font-semibold text-muted-foreground">Listing no longer available</p>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {listing && <span className="font-medium text-foreground">{formatPriceCents(listing.price_cents)}</span>}
              {listing?.status === "sold" && (
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                  Sold
                </Badge>
              )}
              <span className="inline-flex items-center gap-1">
                {other?.is_business ? (
                  <Building2 className="size-3" aria-hidden="true" />
                ) : (
                  <User className="size-3" aria-hidden="true" />
                )}
                {buying ? `Seller: ${otherName}` : `Buyer: ${otherName}`}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="py-0">
        <CardContent className="space-y-3 p-4">
          {messages.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No messages yet. Say hi!</p>
          ) : (
            <ol className="space-y-3" aria-label={`Conversation with ${otherName}`}>
              {messages.map((message) => {
                const mine = message.sender_id === user.id;
                return (
                  <li key={message.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                    <p className="sr-only">{mine ? "You said:" : `${otherName} said:`}</p>
                    <div
                      className={cn(
                        "max-w-[85%] whitespace-pre-line break-words rounded-2xl px-3.5 py-2 text-sm sm:max-w-[75%]",
                        mine
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm bg-muted text-foreground"
                      )}
                    >
                      {message.body}
                    </div>
                    <span className="mt-1 px-1 text-[11px] text-muted-foreground">
                      <time dateTime={message.created_at}>{formatRelativeTime(message.created_at, now)}</time>
                      {message.id === lastMine?.id && message.read_at && " · Seen"}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>

      <ThreadReplyForm conversationId={conversation.id} />
      <p className="text-xs text-muted-foreground">
        PartCycle doesn&apos;t handle payments or shipping. Agree on a price, meet somewhere public
        for pickup, and inspect the part before you pay.
      </p>
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function ThreadPage(props: PageProps<"/inbox/[id]">) {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-10">
      <Link
        href="/inbox"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to inbox
      </Link>
      <Suspense fallback={<ThreadSkeleton />}>
        <Thread params={props.params} />
      </Suspense>
    </div>
  );
}

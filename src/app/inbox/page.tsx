import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, MessageCircle, User, Wrench } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import { getConversations, getMessages } from "@/lib/messaging/queries";
import { buildInbox, formatRelativeTime, type InboxEntry } from "@/lib/messaging/inbox";
import { RealtimeMessages } from "@/components/realtime-messages";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Inbox · PartCycle",
};

function InboxRow({ entry, now, index }: { entry: InboxEntry; now: Date; index: number }) {
  const unread = entry.unread > 0;
  return (
    <li className="animate-fade-up" style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}>
      <Link
        href={`/inbox/${entry.id}`}
        className={cn(
          "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60",
          unread && "bg-primary/5"
        )}
      >
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
          {entry.listing?.image_url ? (
            <img src={entry.listing.image_url} alt="" className="size-full object-cover" />
          ) : (
            <Wrench className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className={cn("truncate text-sm", unread ? "font-semibold" : "font-medium")}>
              {entry.listing?.title ?? "Listing no longer available"}
            </p>
            <time
              dateTime={entry.activityAt}
              className={cn("shrink-0 text-xs", unread ? "font-medium text-primary" : "text-muted-foreground")}
            >
              {formatRelativeTime(entry.activityAt, now)}
            </time>
          </div>
          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            {entry.otherIsBusiness ? (
              <Building2 className="size-3 shrink-0" aria-hidden="true" />
            ) : (
              <User className="size-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{entry.otherName}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{entry.role === "buying" ? "You're buying" : "You're selling"}</span>
            {entry.listing?.status === "sold" && (
              <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">
                Sold
              </Badge>
            )}
          </p>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className={cn("truncate text-sm", unread ? "text-foreground" : "text-muted-foreground")}>
              {entry.lastMessage
                ? `${entry.lastMessage.fromMe ? "You: " : ""}${entry.lastMessage.body}`
                : "No messages yet"}
            </p>
            {unread && (
              <span
                className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground"
                aria-label={`${entry.unread} unread`}
              >
                {entry.unread}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}

async function InboxContent() {
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/inbox");

  const supabase = await createClient();
  let entries: InboxEntry[];
  try {
    const conversations = await getConversations(supabase);
    const messages = await getMessages(supabase, conversations.map((c) => c.id));
    entries = buildInbox(conversations, messages, user.id);
  } catch (error) {
    console.error("Failed to load the inbox", error);
    return (
      <Card className="border-destructive/30 bg-destructive/10">
        <CardContent className="text-sm text-destructive">
          Couldn&apos;t load your conversations. Please refresh to try again.
        </CardContent>
      </Card>
    );
  }

  if (entries.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 py-10 text-center">
          <MessageCircle className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-heading text-lg font-semibold">No conversations yet</p>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            Find a part and hit &ldquo;Message seller&rdquo;. Buyers who message about your
            listings will show up here too.
          </p>
          <Button asChild>
            <Link href="/search">Find parts</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const now = new Date();
  return (
    <Card className="overflow-hidden py-0">
      <ul className="divide-y">
        {entries.map((entry, index) => (
          <InboxRow key={entry.id} entry={entry} now={now} index={index} />
        ))}
      </ul>
    </Card>
  );
}

function InboxSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

export default function InboxPage() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
      <PageHeader eyebrow="Messages" title="Inbox" description="Your conversations with buyers and sellers." />
      <RealtimeMessages />
      <Suspense fallback={<InboxSkeleton />}>
        <InboxContent />
      </Suspense>
    </div>
  );
}

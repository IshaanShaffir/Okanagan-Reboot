// Shapes and pure helpers behind the inbox and thread pages (#33). Framework-free so
// they're unit tested without a database; queries.ts does the fetching.

export interface ProfileSummary {
  display_name: string | null;
  is_business: boolean;
  business_name: string | null;
}

export interface ConversationRow {
  id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  /** null when RLS hides the listing (the seller moved it back to draft). */
  listing: {
    id: string;
    title: string;
    image_url: string | null;
    price_cents: number;
    status: string;
  } | null;
  buyer: ProfileSummary | null;
  seller: ProfileSummary | null;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface InboxEntry {
  id: string;
  /** Whether the viewer is the buyer or the seller in this conversation. */
  role: "buying" | "selling";
  otherName: string;
  otherIsBusiness: boolean;
  listing: ConversationRow["listing"];
  lastMessage: { body: string; fromMe: boolean; createdAt: string } | null;
  unread: number;
  /** Last message time, or when the conversation was opened. */
  activityAt: string;
}

/** The name to show for a person: business name for yards, else display name. */
export function displayName(profile: ProfileSummary | null): string {
  if (!profile) return "PartCycle user";
  if (profile.is_business && profile.business_name?.trim()) return profile.business_name.trim();
  return profile.display_name?.trim() || "PartCycle user";
}

/** Messages the viewer received and hasn't read yet. */
export function isUnreadFor(message: Pick<MessageRow, "sender_id" | "read_at">, viewerId: string): boolean {
  return message.sender_id !== viewerId && message.read_at === null;
}

/** One entry per conversation, most recent activity first. */
export function buildInbox(conversations: ConversationRow[], messages: MessageRow[], viewerId: string): InboxEntry[] {
  const byConversation = new Map<string, MessageRow[]>();
  for (const message of messages) {
    const list = byConversation.get(message.conversation_id) ?? [];
    list.push(message);
    byConversation.set(message.conversation_id, list);
  }

  return conversations
    .map((conversation): InboxEntry => {
      const thread = byConversation.get(conversation.id) ?? [];
      const last = thread.reduce<MessageRow | null>(
        (latest, message) => (!latest || message.created_at > latest.created_at ? message : latest),
        null
      );
      const buying = conversation.buyer_id === viewerId;
      const other = buying ? conversation.seller : conversation.buyer;
      return {
        id: conversation.id,
        role: buying ? "buying" : "selling",
        otherName: displayName(other),
        otherIsBusiness: Boolean(other?.is_business),
        listing: conversation.listing,
        lastMessage: last
          ? { body: last.body, fromMe: last.sender_id === viewerId, createdAt: last.created_at }
          : null,
        unread: thread.filter((message) => isUnreadFor(message, viewerId)).length,
        activityAt: last?.created_at ?? conversation.created_at,
      };
    })
    .sort((a, b) => b.activityAt.localeCompare(a.activityAt));
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", else a date. */
export function formatRelativeTime(iso: string, now: Date): string {
  const then = new Date(iso);
  const seconds = Math.max(0, Math.round((now.getTime() - then.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** Badge text for an unread count: nothing at zero, "9+" past nine. */
export function unreadBadge(count: number): string | null {
  if (count <= 0) return null;
  return count > 9 ? "9+" : String(count);
}

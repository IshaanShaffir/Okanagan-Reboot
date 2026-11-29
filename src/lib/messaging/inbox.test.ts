import { describe, expect, it } from "vitest";
import {
  buildInbox,
  displayName,
  formatRelativeTime,
  isUnreadFor,
  unreadBadge,
  type ConversationRow,
  type MessageRow,
} from "./inbox";

const ME = "me";
const YARD = { display_name: "Dave", is_business: true, business_name: "Okanagan Auto Recyclers" };
const PERSON = { display_name: "Priya", is_business: false, business_name: null };
const LISTING = { id: "l1", title: "Alternator", image_url: null, price_cents: 12000, status: "published" };

function conversation(overrides: Partial<ConversationRow> & { id: string }): ConversationRow {
  return {
    buyer_id: ME,
    seller_id: "yard",
    created_at: "2026-11-28T10:00:00Z",
    listing: LISTING,
    buyer: PERSON,
    seller: YARD,
    ...overrides,
  };
}

let seq = 0;
function message(conversation_id: string, sender_id: string, created_at: string, read_at: string | null = null): MessageRow {
  return { id: `m${++seq}`, conversation_id, sender_id, body: `from ${sender_id} at ${created_at}`, created_at, read_at };
}

describe("buildInbox", () => {
  it("shows the other person, the last message and unread count, newest activity first", () => {
    const inbox = buildInbox(
      [
        conversation({ id: "older" }),
        conversation({ id: "newer", buyer_id: "priya", seller_id: ME, buyer: PERSON, seller: PERSON }),
      ],
      [
        message("older", ME, "2026-11-28T10:01:00Z"),
        message("older", "yard", "2026-11-28T10:05:00Z"),
        message("newer", "priya", "2026-11-28T11:00:00Z"),
        message("newer", "priya", "2026-11-28T11:02:00Z"),
      ],
      ME
    );

    expect(inbox.map((entry) => entry.id)).toEqual(["newer", "older"]);
    expect(inbox[0]).toMatchObject({ role: "selling", otherName: "Priya", unread: 2 });
    expect(inbox[1]).toMatchObject({
      role: "buying",
      otherName: "Okanagan Auto Recyclers",
      otherIsBusiness: true,
      unread: 1,
      lastMessage: { fromMe: false, createdAt: "2026-11-28T10:05:00Z" },
    });
  });

  it("doesn't count my own messages, or ones already read, as unread", () => {
    const [entry] = buildInbox(
      [conversation({ id: "c" })],
      [
        message("c", ME, "2026-11-28T10:01:00Z"),
        message("c", "yard", "2026-11-28T10:02:00Z", "2026-11-28T10:03:00Z"),
        message("c", ME, "2026-11-28T10:04:00Z"),
      ],
      ME
    );
    expect(entry.unread).toBe(0);
    expect(entry.lastMessage).toMatchObject({ fromMe: true });
  });

  it("falls back to when the conversation started if it has no messages", () => {
    const [entry] = buildInbox([conversation({ id: "empty" })], [], ME);
    expect(entry.lastMessage).toBeNull();
    expect(entry.activityAt).toBe("2026-11-28T10:00:00Z");
  });

  it("keeps a conversation whose listing is now hidden", () => {
    const [entry] = buildInbox([conversation({ id: "c", listing: null })], [], ME);
    expect(entry.listing).toBeNull();
  });
});

describe("displayName", () => {
  it("prefers the business name for yards, then display name, then a fallback", () => {
    expect(displayName(YARD)).toBe("Okanagan Auto Recyclers");
    expect(displayName({ ...YARD, business_name: "  " })).toBe("Dave");
    expect(displayName(PERSON)).toBe("Priya");
    expect(displayName({ display_name: null, is_business: false, business_name: null })).toBe("PartCycle user");
    expect(displayName(null)).toBe("PartCycle user");
  });
});

describe("isUnreadFor", () => {
  it("is only true for unread messages someone else sent", () => {
    expect(isUnreadFor({ sender_id: "yard", read_at: null }, ME)).toBe(true);
    expect(isUnreadFor({ sender_id: ME, read_at: null }, ME)).toBe(false);
    expect(isUnreadFor({ sender_id: "yard", read_at: "2026-11-28T10:00:00Z" }, ME)).toBe(false);
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-11-28T12:00:00Z");
  it.each([
    ["2026-11-28T11:59:30Z", "just now"],
    ["2026-11-28T11:55:00Z", "5 min ago"],
    ["2026-11-28T09:00:00Z", "3 h ago"],
    ["2026-11-27T10:00:00Z", "yesterday"],
    ["2026-11-24T12:00:00Z", "4 days ago"],
    ["2026-12-01T12:00:00Z", "just now"],
  ])("%s → %s", (iso, expected) => {
    expect(formatRelativeTime(iso, now)).toBe(expected);
  });

  it("shows a date for anything older than a week, with the year if it differs", () => {
    expect(formatRelativeTime("2026-11-01T12:00:00Z", now)).toMatch(/Nov/);
    expect(formatRelativeTime("2025-11-01T12:00:00Z", now)).toMatch(/2025/);
  });
});

describe("unreadBadge", () => {
  it("hides at zero and caps at 9+", () => {
    expect(unreadBadge(0)).toBeNull();
    expect(unreadBadge(3)).toBe("3");
    expect(unreadBadge(12)).toBe("9+");
  });
});

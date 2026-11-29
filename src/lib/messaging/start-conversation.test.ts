import { describe, expect, it, vi } from "vitest";
import { MAX_MESSAGE_LENGTH, startConversation, type MessagingStore, type StoreListing } from "./start-conversation";

const LISTING_ID = "13000000-0000-0000-0000-000000000001";
const SELLER = "seller-id";
const BUYER = "buyer-id";

function fakeStore(options: {
  listing?: StoreListing | null;
  existing?: string | null;
  /** What createConversation returns; null simulates losing a race to a duplicate insert. */
  created?: string | null;
  /** What findConversation returns after a lost race. */
  afterRace?: string | null;
} = {}) {
  const listing = options.listing === undefined
    ? { id: LISTING_ID, seller_id: SELLER, status: "published" }
    : options.listing;
  const find = vi.fn<MessagingStore["findConversation"]>();
  find.mockResolvedValueOnce(options.existing ?? null);
  find.mockResolvedValue(options.afterRace ?? null);
  const store = {
    getListing: vi.fn<MessagingStore["getListing"]>().mockResolvedValue(listing),
    findConversation: find,
    createConversation: vi
      .fn<MessagingStore["createConversation"]>()
      .mockResolvedValue(options.created === undefined ? "new-convo" : options.created),
    sendMessage: vi.fn<MessagingStore["sendMessage"]>().mockResolvedValue(undefined),
  } satisfies MessagingStore;
  return store;
}

const input = (body = "Hi! Is the Alternator still available?") => ({ listingId: LISTING_ID, body });

describe("startConversation", () => {
  it("creates a conversation with the listing's seller and sends the first message", async () => {
    const store = fakeStore();

    const result = await startConversation(store, BUYER, input());

    expect(result).toEqual({ ok: true, conversationId: "new-convo", startedNew: true });
    expect(store.createConversation).toHaveBeenCalledWith(LISTING_ID, BUYER, SELLER);
    expect(store.sendMessage).toHaveBeenCalledWith("new-convo", BUYER, "Hi! Is the Alternator still available?");
  });

  it("reuses the buyer's existing conversation instead of opening a second one", async () => {
    const store = fakeStore({ existing: "old-convo" });

    const result = await startConversation(store, BUYER, input("Still keen, can I grab it Saturday?"));

    expect(result).toEqual({ ok: true, conversationId: "old-convo", startedNew: false });
    expect(store.createConversation).not.toHaveBeenCalled();
    expect(store.sendMessage).toHaveBeenCalledWith("old-convo", BUYER, "Still keen, can I grab it Saturday?");
  });

  it("recovers when a double-click races another insert for the same listing", async () => {
    const store = fakeStore({ created: null, afterRace: "raced-convo" });

    const result = await startConversation(store, BUYER, input());

    expect(result).toMatchObject({ ok: true, conversationId: "raced-convo" });
    expect(store.sendMessage).toHaveBeenCalledWith("raced-convo", BUYER, expect.any(String));
  });

  it("won't let a seller message themselves", async () => {
    const store = fakeStore();

    const result = await startConversation(store, SELLER, input());

    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/your own listing/) });
    expect(store.sendMessage).not.toHaveBeenCalled();
  });

  it("requires a signed-in buyer", async () => {
    const store = fakeStore();

    expect(await startConversation(store, null, input())).toMatchObject({ ok: false });
    expect(store.getListing).not.toHaveBeenCalled();
  });

  it("refuses new conversations on sold listings", async () => {
    const store = fakeStore({ listing: { id: LISTING_ID, seller_id: SELLER, status: "sold" } });

    const result = await startConversation(store, BUYER, input());

    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/sold/) });
    expect(store.createConversation).not.toHaveBeenCalled();
  });

  it("still lets an existing conversation continue after the part sells", async () => {
    const store = fakeStore({
      listing: { id: LISTING_ID, seller_id: SELLER, status: "sold" },
      existing: "old-convo",
    });

    expect(await startConversation(store, BUYER, input("Thanks, picked it up!"))).toMatchObject({ ok: true });
  });

  it("reports a missing or hidden listing", async () => {
    const store = fakeStore({ listing: null });

    expect(await startConversation(store, BUYER, input())).toMatchObject({
      ok: false,
      error: expect.stringMatching(/no longer available/),
    });
  });

  it.each([
    ["a blank message", "   ", /Write a message/],
    ["an overlong message", "x".repeat(MAX_MESSAGE_LENGTH + 1), /under 2000/],
  ])("rejects %s before touching the database", async (_label, body, error) => {
    const store = fakeStore();

    expect(await startConversation(store, BUYER, input(body))).toMatchObject({ ok: false, error: expect.stringMatching(error) });
    expect(store.getListing).not.toHaveBeenCalled();
  });

  it("rejects a malformed listing id", async () => {
    const store = fakeStore();

    expect(await startConversation(store, BUYER, { listingId: "nope", body: "hi" })).toMatchObject({ ok: false });
    expect(store.getListing).not.toHaveBeenCalled();
  });

  it("trims the message before sending", async () => {
    const store = fakeStore();

    await startConversation(store, BUYER, input("  hello  \n"));

    expect(store.sendMessage).toHaveBeenCalledWith("new-convo", BUYER, "hello");
  });
});

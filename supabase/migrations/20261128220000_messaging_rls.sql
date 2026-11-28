-- Messaging RLS (#31).
--
-- The `conversations` and `messages` tables already exist (#11) with RLS enabled and no
-- policies, i.e. nobody but the service role can touch them. This migration opens exactly
-- what in-app messaging needs and nothing more:
--
--   conversations  select: only its buyer or seller
--                  insert: only as the buyer, on a published listing, with the listing's
--                          real seller, and never with yourself
--   messages       select: only participants of the conversation
--                  insert: only participants, and sender_id must be you
--                  update: only the recipient, and only the read_at column (mark as read)
--
-- No update/delete on conversations and no delete on messages: not needed for the demo.
-- `anon` (signed-out visitors) gets no access at all.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Lives in `private`, which is not exposed through the Data API, so it can't be
-- called as an RPC from the browser.
create schema if not exists private;

-- Policies run with the caller's rights, and the caller can't read other people's
-- listings until #17 adds listing policies (and never drafts). This SECURITY DEFINER
-- helper looks up the seller of a *published* listing regardless, returning null otherwise.
create or replace function private.published_listing_seller_id(p_listing_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select l.seller_id
  from public.listings l
  where l.id = p_listing_id
    and l.status = 'published'
$$;

revoke all on function private.published_listing_seller_id(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.published_listing_seller_id(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Constraints
-- ---------------------------------------------------------------------------

-- Belt and braces: even the service role can't create a conversation with yourself.
alter table conversations
  add constraint conversations_buyer_is_not_seller check (buyer_id <> seller_id);

-- Messages can't be blank.
alter table messages
  add constraint messages_body_not_blank check (length(btrim(body)) > 0);

-- ---------------------------------------------------------------------------
-- Table privileges (RLS only filters rows; these decide which operations exist at all)
-- ---------------------------------------------------------------------------

revoke all on conversations, messages from anon, authenticated;

grant select, insert on conversations to authenticated;
grant select, insert on messages to authenticated;
-- Column-level: the only thing anyone can ever change on a message is read_at.
grant update (read_at) on messages to authenticated;

-- ---------------------------------------------------------------------------
-- conversations policies
-- ---------------------------------------------------------------------------

create policy "participants can read their conversations"
  on conversations for select
  to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

create policy "buyers can start a conversation on a published listing"
  on conversations for insert
  to authenticated
  with check (
    buyer_id = (select auth.uid())
    and seller_id <> (select auth.uid())
    and seller_id = private.published_listing_seller_id(listing_id)
  );

-- ---------------------------------------------------------------------------
-- messages policies
-- ---------------------------------------------------------------------------

create policy "participants can read messages"
  on messages for select
  to authenticated
  using (
    exists (
      select 1
      from conversations c
      where c.id = messages.conversation_id
        and (select auth.uid()) in (c.buyer_id, c.seller_id)
    )
  );

create policy "participants can send messages as themselves"
  on messages for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and read_at is null
    and exists (
      select 1
      from conversations c
      where c.id = messages.conversation_id
        and (select auth.uid()) in (c.buyer_id, c.seller_id)
    )
  );

create policy "recipients can mark messages as read"
  on messages for update
  to authenticated
  using (
    sender_id <> (select auth.uid())
    and exists (
      select 1
      from conversations c
      where c.id = messages.conversation_id
        and (select auth.uid()) in (c.buyer_id, c.seller_id)
    )
  )
  with check (
    sender_id <> (select auth.uid())
  );

-- Index for the inbox "unread" badge (#33): unread messages per conversation.
create index if not exists messages_unread_idx
  on messages (conversation_id)
  where read_at is null;

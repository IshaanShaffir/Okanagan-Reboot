-- RLS checks for conversations + messages (#31). Run with `npm run test:rls`.
--
-- Cast:  alice = seller of both listings
--        bob   = buyer
--        carol = unrelated signed-in user
--        anon  = signed-out visitor
-- Each block is one transaction; `rls_test.act_as` impersonates a user until commit.

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres, bypassing RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000002'),
  ('c0000000-0000-0000-0000-000000000003');

insert into profiles (id, display_name) values
  ('a0000000-0000-0000-0000-000000000001', 'Alice (seller)'),
  ('b0000000-0000-0000-0000-000000000002', 'Bob (buyer)'),
  ('c0000000-0000-0000-0000-000000000003', 'Carol (outsider)');

insert into vehicles (id, seller_id, vin) values
  ('f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '19XFB2F59FE000001');

insert into listings (id, vehicle_id, seller_id, title, condition, price_cents, status) values
  ('10000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001', 'Headlight', 'used_good', 12000, 'published'),
  ('10000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001', 'Draft hood', 'used_good', 15000, 'draft');

-- ---------------------------------------------------------------------------
-- Starting a conversation
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('b0000000-0000-0000-0000-000000000002');
select rls_test.expect_ok('buyer can start a conversation on a published listing', $q$
  insert into conversations (id, listing_id, buyer_id, seller_id) values
  ('c1000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001') $q$);
select rls_test.expect_error('buyer cannot start a second conversation on the same listing', $q$
  insert into conversations (listing_id, buyer_id, seller_id) values
  ('10000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002',
   'a0000000-0000-0000-0000-000000000001') $q$);
commit;

begin;
select rls_test.act_as('b0000000-0000-0000-0000-000000000002');
select rls_test.expect_error('buyer cannot name the wrong seller', $q$
  insert into conversations (listing_id, buyer_id, seller_id) values
  ('10000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002',
   'c0000000-0000-0000-0000-000000000003') $q$);
rollback;

begin;
select rls_test.act_as('c0000000-0000-0000-0000-000000000003');
select rls_test.expect_error('user cannot start a conversation on a draft listing', $q$
  insert into conversations (listing_id, buyer_id, seller_id) values
  ('10000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003',
   'a0000000-0000-0000-0000-000000000001') $q$);
rollback;

begin;
select rls_test.act_as('c0000000-0000-0000-0000-000000000003');
select rls_test.expect_error('user cannot start a conversation on behalf of someone else', $q$
  insert into conversations (listing_id, buyer_id, seller_id) values
  ('10000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002',
   'a0000000-0000-0000-0000-000000000001') $q$);
rollback;

begin;
select rls_test.act_as('a0000000-0000-0000-0000-000000000001');
select rls_test.expect_error('seller cannot message themselves about their own listing', $q$
  insert into conversations (listing_id, buyer_id, seller_id) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001') $q$);
rollback;

-- ---------------------------------------------------------------------------
-- Sending messages
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('b0000000-0000-0000-0000-000000000002');
select rls_test.expect_ok('buyer can send a message', $q$
  insert into messages (id, conversation_id, sender_id, body) values
  ('d1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001',
   'b0000000-0000-0000-0000-000000000002', 'Is the headlight still available?') $q$);
select rls_test.expect_error('buyer cannot send a message as the seller', $q$
  insert into messages (conversation_id, sender_id, body) values
  ('c1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Yes!') $q$);
select rls_test.expect_error('cannot send a message that is already marked read', $q$
  insert into messages (conversation_id, sender_id, body, read_at) values
  ('c1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'hi', now()) $q$);
select rls_test.expect_error('cannot send a blank message', $q$
  insert into messages (conversation_id, sender_id, body) values
  ('c1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', '   ') $q$);
commit;

begin;
select rls_test.act_as('a0000000-0000-0000-0000-000000000001');
select rls_test.expect_ok('seller can reply', $q$
  insert into messages (id, conversation_id, sender_id, body) values
  ('d1000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001', 'Yes, pickup in Kelowna anytime.') $q$);
commit;

begin;
select rls_test.act_as('c0000000-0000-0000-0000-000000000003');
select rls_test.expect_error('outsider cannot post into someone else''s conversation', $q$
  insert into messages (conversation_id, sender_id, body) values
  ('c1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'hello?') $q$);
rollback;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('b0000000-0000-0000-0000-000000000002');
select rls_test.expect_count('buyer sees the conversation',
  'select count(*)::int from conversations', 1);
select rls_test.expect_count('buyer sees both messages',
  'select count(*)::int from messages', 2);
rollback;

begin;
select rls_test.act_as('a0000000-0000-0000-0000-000000000001');
select rls_test.expect_count('seller sees the conversation',
  'select count(*)::int from conversations', 1);
select rls_test.expect_count('seller sees both messages',
  'select count(*)::int from messages', 2);
rollback;

begin;
select rls_test.act_as('c0000000-0000-0000-0000-000000000003');
select rls_test.expect_count('outsider sees no conversations',
  'select count(*)::int from conversations', 0);
select rls_test.expect_count('outsider sees no messages',
  'select count(*)::int from messages', 0);
rollback;

begin;
select rls_test.act_as(null);
select rls_test.expect_error('signed-out visitor cannot read conversations',
  'select count(*) from conversations');
select rls_test.expect_error('signed-out visitor cannot read messages',
  'select count(*) from messages');
select rls_test.expect_error('signed-out visitor cannot call the private seller lookup',
  $q$select private.published_listing_seller_id('10000000-0000-0000-0000-000000000001')$q$);
rollback;

-- ---------------------------------------------------------------------------
-- Marking read / editing / deleting
-- ---------------------------------------------------------------------------
begin;
select rls_test.act_as('a0000000-0000-0000-0000-000000000001');
select rls_test.expect_count('recipient (seller) can mark the buyer''s message read', $q$
  with u as (update messages set read_at = now()
             where id = 'd1000000-0000-0000-0000-000000000001' returning 1)
  select count(*)::int from u $q$, 1);
select rls_test.expect_count('sender cannot mark their own message read', $q$
  with u as (update messages set read_at = now()
             where id = 'd1000000-0000-0000-0000-000000000002' returning 1)
  select count(*)::int from u $q$, 0);
select rls_test.expect_error('nobody can edit a message body', $q$
  update messages set body = 'edited' where id = 'd1000000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('nobody can delete messages', $q$
  delete from messages where id = 'd1000000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('nobody can delete conversations', $q$
  delete from conversations where id = 'c1000000-0000-0000-0000-000000000001' $q$);
select rls_test.expect_error('nobody can reassign a conversation', $q$
  update conversations set buyer_id = 'c0000000-0000-0000-0000-000000000003' $q$);
rollback;

begin;
select rls_test.act_as('c0000000-0000-0000-0000-000000000003');
select rls_test.expect_count('outsider cannot mark messages read', $q$
  with u as (update messages set read_at = now() returning 1)
  select count(*)::int from u $q$, 0);
rollback;

-- Realtime messages (#34). Run with `npm run test:rls`.
--
-- Realtime only streams tables in the supabase_realtime publication; RLS (#31, covered
-- in 31_messaging.sql) then decides which subscribers receive each change.

select rls_test.expect_count('messages is published to Realtime', $q$
  select count(*)::int from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages' $q$, 1);

-- Conversations and other user data stay off the stream.
select rls_test.expect_count('nothing else is published to Realtime', $q$
  select count(*)::int from pg_publication_tables
  where pubname = 'supabase_realtime' and tablename <> 'messages' $q$, 0);

-- Realtime messages (#34): stream inserts/updates on `messages` to open threads and
-- inboxes. Supabase Realtime evaluates the table's RLS for each subscriber, so a user
-- only ever receives changes to messages in their own conversations (#31 policies).
--
-- Guarded so it also runs where the supabase_realtime publication doesn't exist yet
-- (the plain-Postgres RLS test harness) and is a no-op if already applied.

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;

#!/usr/bin/env bash
# Runs the RLS checks in supabase/rls-tests/ against a throwaway Postgres 17 container.
#
#   npm run test:rls
#
# Applies every migration in supabase/migrations/ (plus seed.sql) to a fresh database
# that mimics the bits of Supabase that RLS depends on (anon/authenticated roles,
# auth.users, auth.uid()), then runs each supabase/rls-tests/*.sql file. Any failed
# check aborts with a non-zero exit code. Needs Docker; nothing touches the real project.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONTAINER="partcycle-rls-test-$$"
IMAGE="postgres:17-alpine"

cleanup() { docker rm -f "$CONTAINER" >/dev/null 2>&1 || true; }
trap cleanup EXIT

psql_run() { docker exec -i "$CONTAINER" psql -U postgres -q -v ON_ERROR_STOP=1 "$@"; }

echo "Starting $IMAGE..."
docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD=postgres "$IMAGE" >/dev/null
until docker exec "$CONTAINER" pg_isready -U postgres -q 2>/dev/null; do sleep 0.5; done
# pg_isready can pass during the image's init restart; wait for a real query.
until docker exec "$CONTAINER" psql -U postgres -c 'select 1' >/dev/null 2>&1; do sleep 0.5; done

echo "Stubbing Supabase roles and auth..."
psql_run <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;

create schema auth;
-- Only the auth.users columns our migrations read (e.g. the sign-up trigger).
create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'
);
-- Same definition Supabase uses: the `sub` claim of the request's JWT.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Enough of Supabase Storage for the vehicle-photos policies (#19): only the columns
-- and the helper those policies actually reference.
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz not null default now()
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid,
  created_at timestamptz not null default now(),
  metadata jsonb
);
alter table storage.objects enable row level security;
-- Same definition Supabase uses: the path's folder segments, last element dropped.
create function storage.foldername(name text) returns text[] language plpgsql immutable as $$
declare _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end $$;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;

-- Test helpers, callable while impersonating a user.
create schema rls_test;
grant usage on schema rls_test to anon, authenticated, service_role;

-- Impersonate a signed-in user (or anon when p_user is null) for the rest of the transaction.
create function rls_test.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when p_user is null then '' else json_build_object('sub', p_user)::text end, true);
  if p_user is null then set local role anon; else set local role authenticated; end if;
end $$;

-- Fails unless running p_sql raises an error.
create function rls_test.expect_error(p_label text, p_sql text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'PASS  %  (%)', p_label, sqlerrm;
    return;
  end;
  raise exception 'FAIL  %: expected an error but the statement succeeded', p_label;
end $$;

-- Fails unless p_sql (a query returning one integer) returns p_expected.
create function rls_test.expect_count(p_label text, p_sql text, p_expected int) returns void
language plpgsql as $$
declare v_actual int;
begin
  execute p_sql into v_actual;
  if v_actual is distinct from p_expected then
    raise exception 'FAIL  %: expected %, got %', p_label, p_expected, v_actual;
  end if;
  raise notice 'PASS  %', p_label;
end $$;

-- Fails unless running p_sql succeeds.
create function rls_test.expect_ok(p_label text, p_sql text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise notice 'PASS  %', p_label;
exception when others then
  raise exception 'FAIL  %: %', p_label, sqlerrm;
end $$;

grant execute on all functions in schema rls_test to anon, authenticated, service_role;
SQL

echo "Applying migrations..."
for f in "$ROOT"/supabase/migrations/*.sql "$ROOT"/supabase/seed.sql; do
  echo "  $(basename "$f")"
  psql_run < "$f"
done

status=0
for f in "$ROOT"/supabase/rls-tests/*.sql; do
  echo
  echo "== $(basename "$f")"
  if ! psql_run -o /dev/null < "$f" 2>&1 | sed -e 's/^psql:[^:]*:[0-9]*: //' -e 's/^NOTICE:  //'; then
    status=1
  fi
done

echo
if [ "$status" -eq 0 ]; then echo "All RLS checks passed."; else echo "RLS checks FAILED."; fi
exit "$status"

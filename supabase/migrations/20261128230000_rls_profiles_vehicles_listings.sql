-- RLS for profiles, vehicles and listings (#17).
--
-- RLS was enabled on these tables in #11 with no policies (fail closed). This opens:
--
--   profiles   read:   anyone, but only the public columns; phone + email are private
--                      (owners read their own full row via get_my_profile())
--              update: only your own row, only the editable columns
--              insert: never directly; a trigger creates the row on sign-up
--   vehicles   all operations: only the owner (VINs and vehicle details stay private)
--   listings   read:   anyone for published/sold listings; drafts only by their owner
--              write:  only the owner, and only on a vehicle they own
--
-- ai_cache is intentionally untouched here; its lockdown lands after #25 (PR #53).

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

-- Column-level privileges are what keep contact info private: RLS filters rows, it
-- can't hide columns. Consequence for app code: NEVER `.select('*')` on profiles,
-- list the columns (`select('id, display_name, ...')`), or Postgres returns
-- "permission denied for table profiles".
revoke all on profiles from anon, authenticated;

grant select (id, display_name, city_id, is_business, business_name, created_at, updated_at)
  on profiles to anon, authenticated;

grant update (display_name, city_id, phone, email, is_business, business_name)
  on profiles to authenticated;

create policy "profiles are publicly readable (public columns only)"
  on profiles for select
  to anon, authenticated
  using (true);

create policy "users can update their own profile"
  on profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Owner's full profile, including phone and email: supabase.rpc('get_my_profile').
create or replace function public.get_my_profile()
returns setof public.profiles
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.profiles where id = (select auth.uid())
$$;

revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- Keep updated_at honest without letting clients write it.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on profiles
  for each row execute function private.set_updated_at();

-- Create a profiles row for every new auth user (#16). Display name comes from sign-up
-- metadata if the form sends one (options.data.display_name), else the email's local part.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- vehicles (owner only)
-- ---------------------------------------------------------------------------

revoke all on vehicles from anon, authenticated;
grant select, insert, update, delete on vehicles to authenticated;

create policy "owners can read their vehicles"
  on vehicles for select
  to authenticated
  using (seller_id = (select auth.uid()));

create policy "users can add vehicles as themselves"
  on vehicles for insert
  to authenticated
  with check (seller_id = (select auth.uid()));

create policy "owners can update their vehicles"
  on vehicles for update
  to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

create policy "owners can delete their vehicles"
  on vehicles for delete
  to authenticated
  using (seller_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- listings
-- ---------------------------------------------------------------------------

revoke all on listings from anon, authenticated;
grant select on listings to anon, authenticated;
grant insert, update, delete on listings to authenticated;

-- Sold listings stay visible so existing conversations and links don't break;
-- search (#27) should still filter to status = 'published'.
create policy "listings: published and sold are public, drafts owner-only"
  on listings for select
  to anon, authenticated
  using (
    status in ('published', 'sold')
    or seller_id = (select auth.uid())
  );

create policy "owners can create listings on their own vehicles"
  on listings for insert
  to authenticated
  with check (
    seller_id = (select auth.uid())
    and exists (
      select 1 from vehicles v
      where v.id = listings.vehicle_id
        and v.seller_id = (select auth.uid())
    )
  );

create policy "owners can update their listings"
  on listings for update
  to authenticated
  using (seller_id = (select auth.uid()))
  with check (
    seller_id = (select auth.uid())
    and exists (
      select 1 from vehicles v
      where v.id = listings.vehicle_id
        and v.seller_id = (select auth.uid())
    )
  );

create policy "owners can delete their listings"
  on listings for delete
  to authenticated
  using (seller_id = (select auth.uid()));

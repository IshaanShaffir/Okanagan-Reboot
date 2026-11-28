-- PartCycle initial schema (#11)
--
-- Notes on a few calls made here (see the issue/PR discussion for the full reasoning):
--   * All primary keys are uuid (default gen_random_uuid()), except ai_cache which is keyed by vin.
--   * Money is stored as integer cents (price_cents), never floating point dollars.
--   * `vehicles.damage_area` / "near damage" AI flagging was intentionally left out of this pass —
--     product decided it's a maybe-later stretch feature, not core. Add it in a follow-up migration
--     if it comes back into scope.
--   * RLS is enabled in the next migration (20261128190559_enable_rls.sql) with zero policies on
--     user-data tables (fail closed until #17), except `cities` and `part_categories`, which get a
--     public read policy there since they're shared reference data, not user data.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type listing_condition as enum ('new', 'used_good', 'used_fair', 'for_parts');
create type listing_status as enum ('draft', 'published', 'sold');

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

create table cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  lat double precision not null,
  lng double precision not null
);

create table part_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  synonyms text[] not null default '{}',
  avg_weight_kg numeric(8, 2),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  city_id uuid references cities (id),
  phone text,
  email text,
  is_business boolean not null default false,
  business_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Vehicles & listings
-- ---------------------------------------------------------------------------

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references profiles (id) on delete cascade,
  vin text not null,
  year int,
  make text,
  model text,
  trim text,
  engine text,
  transmission text,
  body text,
  odometer_km int,
  city_id uuid references cities (id),
  photo_urls text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index vehicles_seller_id_idx on vehicles (seller_id);
create index vehicles_vin_idx on vehicles (vin);

create table listings (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles (id) on delete cascade,
  seller_id uuid not null references profiles (id) on delete cascade,
  category_id uuid references part_categories (id),
  title text not null,
  description text,
  condition listing_condition not null,
  price_cents integer not null check (price_cents >= 0),
  fit_make text,
  fit_model text,
  fit_year_min int,
  fit_year_max int,
  city_id uuid references cities (id),
  lat double precision,
  lng double precision,
  image_url text,
  status listing_status not null default 'draft',
  ai_suggested boolean not null default false,
  created_at timestamptz not null default now()
);

create index listings_vehicle_id_idx on listings (vehicle_id);
create index listings_seller_id_idx on listings (seller_id);
create index listings_category_id_idx on listings (category_id);
create index listings_status_idx on listings (status);
create index listings_city_id_idx on listings (city_id);

-- ---------------------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------------------

create table conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings (id) on delete cascade,
  buyer_id uuid not null references profiles (id) on delete cascade,
  seller_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (listing_id, buyer_id)
);

create index conversations_buyer_id_idx on conversations (buyer_id);
create index conversations_seller_id_idx on conversations (seller_id);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations (id) on delete cascade,
  sender_id uuid not null references profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index messages_conversation_id_idx on messages (conversation_id);

-- ---------------------------------------------------------------------------
-- AI cache (server-only; accessed with the service role key, which bypasses RLS)
-- ---------------------------------------------------------------------------

create table ai_cache (
  vin text primary key,
  decoded_json jsonb,
  parts_json jsonb,
  created_at timestamptz not null default now()
);

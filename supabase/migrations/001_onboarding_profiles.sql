-- ZENO Phase 2: Onboarding profiles (Chapter 26)
-- Run in Supabase SQL Editor or via CLI

-- Profiles (all users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text,
  full_name text,
  role text check (role in ('passenger', 'service_provider')),
  service_type text check (service_type in ('zenoride', 'zenojourney')),
  onboarding_completed boolean not null default false,
  verification_status text check (
    verification_status in ('pending', 'approved', 'rejected')
  ),
  emergency_contact_name text,
  emergency_contact_phone text,
  gps_tracking_consent boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ZenoRide driver details
create table if not exists public.driver_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  license_document_url text,
  vehicle_registration_document_url text,
  vehicle_type text,
  vehicle_owner_name text,
  vehicle_owner_phone text,
  zone text not null default 'zone_1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ZenoJourney owner details
create table if not exists public.owner_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  m_selen_phone text,
  vehicle_make text,
  vehicle_model text,
  vehicle_year integer,
  vehicle_plate text,
  vehicle_registration_document_url text,
  insurance_document_url text,
  daily_hire_price numeric(10, 2),
  linked_driver_name text,
  linked_driver_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create profile row on sign-up
create or replace function public.handle_new_user ()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, phone)
  values (
    new.id,
    new.phone
  )
  on conflict (id) do update
  set phone = excluded.phone,
      updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- Updated_at helper
create or replace function public.set_updated_at ()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;

create trigger profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

-- RLS
alter table public.profiles enable row level security;
alter table public.driver_profiles enable row level security;
alter table public.owner_profiles enable row level security;

create policy "Users read own profile"
on public.profiles
for select
using (auth.uid () = id);

create policy "Users update own profile"
on public.profiles
for update
using (auth.uid () = id);

create policy "Users insert own profile"
on public.profiles
for insert
with check (auth.uid () = id);

create policy "Users manage own driver profile"
on public.driver_profiles
for all
using (auth.uid () = user_id)
with check (auth.uid () = user_id);

create policy "Users manage own owner profile"
on public.owner_profiles
for all
using (auth.uid () = user_id)
with check (auth.uid () = user_id);

-- Storage: create bucket "registrations" in Dashboard (private).
-- Policies (run after bucket exists):
--
-- create policy "Users upload own docs"
-- on storage.objects for insert
-- with check (bucket_id = 'registrations' and auth.uid()::text = (storage.foldername(name))[1]);
--
-- create policy "Users read own docs"
-- on storage.objects for select
-- using (bucket_id = 'registrations' and auth.uid()::text = (storage.foldername(name))[1]);

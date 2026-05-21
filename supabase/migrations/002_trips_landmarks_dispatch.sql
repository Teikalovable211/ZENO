-- ZENO Phase 3: Landmarks, trips, dispatch & trip history (Chapters 4, 19, 25)

-- Approved landmarks (Honiara)
create table if not exists public.landmarks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  zone text not null default 'zone_1',
  status text not null default 'approved' check (status in ('approved', 'pending', 'rejected')),
  created_at timestamptz not null default now()
);

create unique index if not exists landmarks_name_unique on public.landmarks (name);
create index if not exists landmarks_name_idx on public.landmarks (name);
create index if not exists landmarks_status_idx on public.landmarks (status);

-- Vehicle rank fare configuration
create table if not exists public.vehicle_ranks (
  id text primary key,
  label text not null,
  description text,
  multiplier numeric(4, 2) not null default 1.0,
  base_fare_sbd numeric(10, 2) not null,
  per_km_sbd numeric(10, 2) not null,
  sort_order int not null default 0
);

insert into public.vehicle_ranks (id, label, description, multiplier, base_fare_sbd, per_km_sbd, sort_order)
values
  ('economy', 'Economy', 'Caldina, Hiace', 1.0, 15, 3.5, 1),
  ('standard', 'Standard', 'RAV4', 1.2, 20, 4.0, 2),
  ('premium', 'Premium', 'Land Cruiser, Shuttle', 1.5, 30, 5.0, 3)
on conflict (id) do nothing;

-- Driver online status
alter table public.driver_profiles
add column if not exists is_online boolean not null default false;

-- Trips (active lifecycle + completed history for Admin Report Builder)
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  trip_id text unique not null,
  passenger_id uuid not null references public.profiles (id) on delete cascade,
  driver_id uuid references public.profiles (id),
  vehicle_plate text,
  vehicle_rank text not null references public.vehicle_ranks (id),
  pickup_landmark_id uuid references public.landmarks (id),
  pickup_landmark_name text not null,
  dropoff_landmark_id uuid references public.landmarks (id),
  dropoff_landmark_name text not null,
  pickup_latitude double precision not null,
  pickup_longitude double precision not null,
  dropoff_latitude double precision not null,
  dropoff_longitude double precision not null,
  trip_distance_km numeric(10, 2),
  trip_duration_minutes int,
  fare_amount numeric(10, 2) not null,
  payment_method text check (payment_method in ('m_selen', 'cash')),
  status text not null default 'broadcasting' check (
    status in (
      'broadcasting',
      'accepted',
      'in_progress',
      'completed',
      'cancelled'
    )
  ),
  broadcast_round int not null default 1,
  broadcast_expires_at timestamptz not null,
  accepted_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists trips_status_idx on public.trips (status);
create index if not exists trips_passenger_idx on public.trips (passenger_id);
create index if not exists trips_driver_idx on public.trips (driver_id);
create index if not exists trips_broadcast_expires_idx on public.trips (broadcast_expires_at);
create index if not exists trips_created_at_idx on public.trips (created_at desc);

-- Admin Report Builder: queryable trip history view (Chapter 25)
create or replace view public.trip_history as
select
  t.id,
  t.trip_id,
  t.passenger_id,
  pp.full_name as passenger_name,
  t.driver_id,
  dp.full_name as driver_name,
  t.vehicle_plate,
  vr.label as vehicle_rank_label,
  t.pickup_landmark_name as pickup_landmark,
  t.dropoff_landmark_name as dropoff_landmark,
  t.trip_distance_km as trip_distance,
  t.trip_duration_minutes as trip_duration,
  t.fare_amount,
  t.payment_method,
  t.status as trip_status,
  t.completed_at as timestamp,
  t.created_at
from public.trips t
left join public.profiles pp on pp.id = t.passenger_id
left join public.profiles dp on dp.id = t.driver_id
left join public.vehicle_ranks vr on vr.id = t.vehicle_rank
where t.status = 'completed';

-- Trip ID generator (ZN-#####)
create or replace function public.generate_trip_id ()
returns text
language plpgsql
as $$
declare
  v_id text;
begin
  loop
    v_id := 'ZN-' || lpad((floor(random() * 100000))::int::text, 5, '0');
    exit when not exists (
      select 1 from public.trips where trip_id = v_id
    );
  end loop;
  return v_id;
end;
$$;

-- Re-broadcast expired trips (30s window)
create or replace function public.rebroadcast_expired_trips ()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update public.trips
  set
    broadcast_round = broadcast_round + 1,
    broadcast_expires_at = now() + interval '30 seconds',
    updated_at = now()
  where
    status = 'broadcasting'
    and driver_id is null
    and broadcast_expires_at < now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Atomic trip accept (instant lock — disappears for other drivers via realtime)
create or replace function public.accept_trip (
  p_trip_uuid uuid,
  p_driver_id uuid,
  p_vehicle_plate text default null
)
returns public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
begin
  perform public.rebroadcast_expired_trips();

  select * into v_trip
  from public.trips
  where id = p_trip_uuid
  for update;

  if not found then
    raise exception 'Trip not found';
  end if;

  if v_trip.status <> 'broadcasting' or v_trip.driver_id is not null then
    raise exception 'Trip no longer available';
  end if;

  if v_trip.broadcast_expires_at < now() then
    raise exception 'Trip offer expired — wait for rebroadcast';
  end if;

  if not exists (
    select 1
    from public.driver_profiles
    where user_id = p_driver_id
      and is_online = true
  ) then
    raise exception 'Driver must be online to accept trips';
  end if;

  update public.trips
  set
    driver_id = p_driver_id,
    vehicle_plate = coalesce(p_vehicle_plate, vehicle_plate),
    status = 'accepted',
    accepted_at = now(),
    updated_at = now()
  where id = p_trip_uuid
  returning * into v_trip;

  return v_trip;
end;
$$;

-- Complete trip → permanent history row (same table, status = completed)
create or replace function public.complete_trip (
  p_trip_uuid uuid,
  p_payment_method text default 'm_selen'
)
returns public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
begin
  if p_payment_method not in ('m_selen', 'cash') then
    raise exception 'Invalid payment method';
  end if;

  update public.trips
  set
    status = 'completed',
    payment_method = p_payment_method,
    completed_at = now(),
    trip_duration_minutes = coalesce(
      trip_duration_minutes,
      greatest(1, extract(epoch from (now() - coalesce(accepted_at, created_at)))::int / 60)
    ),
    updated_at = now()
  where
    id = p_trip_uuid
    and status in ('accepted', 'in_progress')
  returning * into v_trip;

  if not found then
    raise exception 'Trip not found or cannot be completed';
  end if;

  return v_trip;
end;
$$;

-- Seed Honiara landmarks (Chapter 4.4)
insert into public.landmarks (name, latitude, longitude, zone, status)
values
  ('Central Market', -9.4336, 159.9553, 'zone_1', 'approved'),
  ('White River', -9.4590, 159.9250, 'zone_1', 'approved'),
  ('Kukum Highway', -9.4410, 159.9700, 'zone_1', 'approved'),
  ('Honiara Hospital', -9.4280, 159.9490, 'zone_1', 'approved'),
  ('Point Cruz', -9.4260, 159.9520, 'zone_1', 'approved'),
  ('China Town', -9.4345, 159.9580, 'zone_1', 'approved'),
  ('Burns Creek', -9.4480, 159.9800, 'zone_1', 'approved'),
  ('Henderson', -9.4620, 160.0200, 'zone_1', 'approved'),
  ('Airport', -9.4280, 160.0550, 'zone_1', 'approved'),
  ('Town Ground', -9.4310, 159.9530, 'zone_1', 'approved')
on conflict (name) do nothing;

-- RLS
alter table public.landmarks enable row level security;
alter table public.trips enable row level security;
alter table public.vehicle_ranks enable row level security;

create policy "Anyone reads approved landmarks"
on public.landmarks for select
using (status = 'approved');

create policy "Anyone reads vehicle ranks"
on public.vehicle_ranks for select
using (true);

create policy "Passengers manage own trips"
on public.trips for all
using (auth.uid () = passenger_id)
with check (auth.uid () = passenger_id);

create policy "Drivers read broadcasting trips"
on public.trips for select
using (
  status = 'broadcasting'
  and driver_id is null
  and broadcast_expires_at > now()
);

create policy "Drivers read own assigned trips"
on public.trips for select
using (auth.uid () = driver_id);

create policy "Drivers update own assigned trips"
on public.trips for update
using (auth.uid () = driver_id);

-- Realtime for instant dispatch updates
alter table public.trips replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'trips'
  ) then
    alter publication supabase_realtime add table public.trips;
  end if;
exception
  when others then null;
end;
$$;

-- Allow RPC calls for authenticated users
grant execute on function public.generate_trip_id () to authenticated;
grant execute on function public.rebroadcast_expired_trips () to authenticated;
grant execute on function public.accept_trip (uuid, uuid, text) to authenticated;
grant execute on function public.complete_trip (uuid, text) to authenticated;

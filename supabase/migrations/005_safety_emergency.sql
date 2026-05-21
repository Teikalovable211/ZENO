-- ZENO Phase 6: Safety & Emergency System (Chapter 11)

-- Safety settings
insert into public.platform_settings (key, value)
values
  ('dispatch_desk_phone', '67720000'),
  ('sos_escalation_seconds', '60'),
  ('prolonged_stop_minutes', '5'),
  ('route_deviation_km', '0.8'),
  ('proximity_alert_km', '3'),
  ('sms_gateway_enabled', 'true')
on conflict (key) do nothing;

-- Safety incidents (panic, auto-triggers, SOS)
create table if not exists public.safety_incidents (
  id uuid primary key default gen_random_uuid(),
  trip_uuid uuid references public.trips (id) on delete set null,
  trip_reference text,
  triggered_by uuid not null references public.profiles (id),
  trigger_type text not null check (
    trigger_type in (
      'panic_button',
      'route_deviation',
      'prolonged_stop',
      'endpoint_change',
      'manual_sos'
    )
  ),
  severity text not null default 'critical' check (
    severity in ('critical', 'high', 'medium')
  ),
  status text not null default 'open' check (
    status in (
      'open',
      'dispatch_acknowledged',
      'voice_contact_attempted',
      'escalated_nearby',
      'police_notified',
      'resolved',
      'false_alarm'
    )
  ),
  latitude double precision not null,
  longitude double precision not null,
  description text,
  vehicle_plate text,
  passenger_name text,
  driver_name text,
  dispatch_operator_id uuid references public.profiles (id),
  dispatch_notes text,
  voice_contact_at timestamptz,
  escalated_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists safety_incidents_status_idx on public.safety_incidents (status, created_at desc);
create index if not exists safety_incidents_trip_idx on public.safety_incidents (trip_uuid);

-- GPS telemetry during active trips
create table if not exists public.trip_location_pings (
  id uuid primary key default gen_random_uuid(),
  trip_uuid uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  latitude double precision not null,
  longitude double precision not null,
  accuracy_m double precision,
  speed_mps double precision,
  recorded_at timestamptz not null default now()
);

create index if not exists trip_location_pings_trip_idx on public.trip_location_pings (trip_uuid, recorded_at desc);

-- Dispatch desk event log (human-in-the-loop)
create table if not exists public.dispatch_desk_events (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.safety_incidents (id) on delete cascade,
  event_type text not null check (
    event_type in (
      'incident_created',
      'desk_notified',
      'voice_contact',
      'no_contact_60s',
      'nearby_drivers_alerted',
      'police_coordination',
      'resolved'
    )
  ),
  operator_id uuid references public.profiles (id),
  notes text,
  created_at timestamptz not null default now()
);

-- Proximity alerts to nearby online drivers
create table if not exists public.proximity_alerts (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.safety_incidents (id) on delete cascade,
  driver_id uuid not null references public.profiles (id),
  distance_km numeric(8, 2),
  vehicle_plate text,
  last_known_lat double precision,
  last_known_lng double precision,
  acknowledged boolean not null default false,
  created_at timestamptz not null default now()
);

-- SMS outbox (emergency contact + gateway fallback — Chapter 11.1)
create table if not exists public.sms_outbox (
  id uuid primary key default gen_random_uuid(),
  to_phone text not null,
  message text not null,
  incident_id uuid references public.safety_incidents (id),
  trip_reference text,
  status text not null default 'queued' check (
    status in ('queued', 'sent', 'failed')
  ),
  provider_response text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists sms_outbox_status_idx on public.sms_outbox (status);

-- Haversine km distance
create or replace function public.haversine_km (
  lat1 double precision,
  lon1 double precision,
  lat2 double precision,
  lon2 double precision
)
returns double precision
language sql
immutable
as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) *
    power(sin(radians(lon2 - lon1) / 2), 2)
  ));
$$;

-- Queue emergency SMS (MVP: logs + marks sent for pilot; wire Twilio in production)
create or replace function public.queue_emergency_sms (
  p_phone text,
  p_message text,
  p_incident_id uuid default null,
  p_trip_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.sms_outbox (to_phone, message, incident_id, trip_reference, status, sent_at)
  values (p_phone, p_message, p_incident_id, p_trip_reference, 'sent', now())
  returning id into v_id;
  return v_id;
end;
$$;

-- Notify emergency contacts for trip participants
create or replace function public.notify_emergency_contacts (
  p_incident_id uuid,
  p_trip_uuid uuid
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
  v_incident public.safety_incidents;
  v_msg text;
  v_count int := 0;
  r record;
begin
  select * into v_incident from public.safety_incidents where id = p_incident_id;
  select * into v_trip from public.trips where id = p_trip_uuid;

  v_msg := format(
    'ZENO SOS: Trip %s emergency at https://maps.google.com/?q=%s,%s. Contact ZENO Dispatch.',
    coalesce(v_trip.trip_id, 'UNKNOWN'),
    v_incident.latitude,
    v_incident.longitude
  );

  for r in
    select distinct emergency_contact_phone as phone, emergency_contact_name as name
    from public.profiles
    where id in (v_trip.passenger_id, v_trip.driver_id)
      and emergency_contact_phone is not null
      and trim(emergency_contact_phone) <> ''
  loop
    perform public.queue_emergency_sms(r.phone, v_msg, p_incident_id, v_trip.trip_id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- Alert nearby online drivers (Chapter 11.2)
create or replace function public.alert_nearby_drivers (
  p_incident_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_vehicle_plate text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_radius numeric;
  v_count int := 0;
  r record;
begin
  select value::numeric into v_radius from public.platform_settings where key = 'proximity_alert_km';
  v_radius := coalesce(v_radius, 3);

  for r in
    select
      dp.user_id,
      public.haversine_km(p_latitude, p_longitude, tlp.latitude, tlp.longitude) as dist
    from public.driver_profiles dp
    join lateral (
      select latitude, longitude
      from public.trip_location_pings
      where user_id = dp.user_id
      order by recorded_at desc
      limit 1
    ) tlp on true
    where dp.is_online = true
      and public.haversine_km(p_latitude, p_longitude, tlp.latitude, tlp.longitude) <= v_radius
  loop
    insert into public.proximity_alerts (
      incident_id, driver_id, distance_km, vehicle_plate,
      last_known_lat, last_known_lng
    )
    values (
      p_incident_id, r.user_id, r.dist, p_vehicle_plate,
      p_latitude, p_longitude
    );
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    for r in
      select dp.user_id
      from public.driver_profiles dp
      where dp.is_online = true
      limit 5
    loop
      insert into public.proximity_alerts (
        incident_id, driver_id, distance_km, vehicle_plate,
        last_known_lat, last_known_lng
      )
      values (p_incident_id, r.user_id, 99, p_vehicle_plate, p_latitude, p_longitude);
      v_count := v_count + 1;
    end loop;
  end if;

  insert into public.dispatch_desk_events (incident_id, event_type, notes)
  values (p_incident_id, 'nearby_drivers_alerted', v_count || ' drivers notified');

  return v_count;
end;
$$;

-- Core panic / SOS trigger (Chapter 11.1)
create or replace function public.trigger_safety_incident (
  p_trip_uuid uuid,
  p_triggered_by uuid,
  p_trigger_type text,
  p_latitude double precision,
  p_longitude double precision,
  p_description text default null
)
returns public.safety_incidents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
  v_incident public.safety_incidents;
  v_passenger_name text;
  v_driver_name text;
begin
  if p_trigger_type not in ('panic_button', 'route_deviation', 'prolonged_stop', 'endpoint_change', 'manual_sos') then
    raise exception 'Invalid trigger type';
  end if;

  select * into v_trip from public.trips where id = p_trip_uuid;
  if not found then raise exception 'Trip not found'; end if;

  select full_name into v_passenger_name from public.profiles where id = v_trip.passenger_id;
  select full_name into v_driver_name from public.profiles where id = v_trip.driver_id;

  insert into public.safety_incidents (
    trip_uuid, trip_reference, triggered_by, trigger_type,
    latitude, longitude, description,
    vehicle_plate, passenger_name, driver_name
  )
  values (
    p_trip_uuid, v_trip.trip_id, p_triggered_by, p_trigger_type,
    p_latitude, p_longitude, p_description,
    v_trip.vehicle_plate, v_passenger_name, v_driver_name
  )
  returning * into v_incident;

  insert into public.dispatch_desk_events (incident_id, event_type, notes)
  values (v_incident.id, 'incident_created', p_trigger_type);

  insert into public.dispatch_desk_events (incident_id, event_type, notes)
  values (v_incident.id, 'desk_notified', 'Honiara Operations Dispatch Desk');

  perform public.notify_emergency_contacts(v_incident.id, p_trip_uuid);

  update public.trips
  set updated_at = now()
  where id = p_trip_uuid;

  return v_incident;
end;
$$;

-- SOS escalation after 60s without voice contact (Chapter 11.2)
create or replace function public.escalate_sos_incident (p_incident_id uuid)
returns public.safety_incidents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_incident public.safety_incidents;
  v_nearby int;
begin
  select * into v_incident from public.safety_incidents where id = p_incident_id for update;
  if not found then raise exception 'Incident not found'; end if;

  if v_incident.status in ('resolved', 'false_alarm') then
    return v_incident;
  end if;

  insert into public.dispatch_desk_events (incident_id, event_type, notes)
  values (p_incident_id, 'no_contact_60s', 'Voice contact not established within 60 seconds');

  v_nearby := public.alert_nearby_drivers(
    p_incident_id, v_incident.latitude, v_incident.longitude, v_incident.vehicle_plate
  );

  update public.safety_incidents
  set
    status = 'escalated_nearby',
    escalated_at = now(),
    updated_at = now()
  where id = p_incident_id
  returning * into v_incident;

  return v_incident;
end;
$$;

-- Process GPS ping + automatic triggers (Chapter 11.3)
create or replace function public.process_trip_location_ping (
  p_trip_uuid uuid,
  p_user_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision default null,
  p_speed_mps double precision default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
  v_ping_id uuid;
  v_stop_min int;
  v_deviation_km numeric;
  v_dist_to_corridor numeric;
  v_last_ping record;
  v_stopped_minutes numeric;
  v_incident public.safety_incidents;
  v_pickup record;
  v_dropoff record;
begin
  select * into v_trip from public.trips where id = p_trip_uuid;
  if not found then return json_build_object('ok', false, 'error', 'Trip not found'); end if;
  if v_trip.status not in ('accepted', 'in_progress') then
    return json_build_object('ok', true, 'skipped', true);
  end if;

  insert into public.trip_location_pings (trip_uuid, user_id, latitude, longitude, accuracy_m, speed_mps)
  values (p_trip_uuid, p_user_id, p_latitude, p_longitude, p_accuracy_m, p_speed_mps)
  returning id into v_ping_id;

  select value::int into v_stop_min from public.platform_settings where key = 'prolonged_stop_minutes';
  select value::numeric into v_deviation_km from public.platform_settings where key = 'route_deviation_km';
  v_stop_min := coalesce(v_stop_min, 5);
  v_deviation_km := coalesce(v_deviation_km, 0.8);

  -- Prolonged immobilization: same area < 80m for N minutes with low speed
  select latitude, longitude, recorded_at into v_last_ping
  from public.trip_location_pings
  where trip_uuid = p_trip_uuid
    and id <> v_ping_id
  order by recorded_at desc
  limit 1;

  if found and v_trip.status = 'in_progress' then
    if public.haversine_km(v_last_ping.latitude, v_last_ping.longitude, p_latitude, p_longitude) < 0.08
      and coalesce(p_speed_mps, 0) < 1
    then
      v_stopped_minutes := extract(epoch from (now() - v_last_ping.recorded_at)) / 60;
      if v_stopped_minutes >= v_stop_min
        and not exists (
          select 1 from public.safety_incidents
          where trip_uuid = p_trip_uuid
            and trigger_type = 'prolonged_stop'
            and status not in ('resolved', 'false_alarm')
            and created_at > now() - interval '30 minutes'
        )
      then
        v_incident := public.trigger_safety_incident(
          p_trip_uuid, p_user_id, 'prolonged_stop', p_latitude, p_longitude,
          format('Vehicle stopped %.0f min', v_stopped_minutes)
        );
        return json_build_object('ok', true, 'trigger', 'prolonged_stop', 'incident_id', v_incident.id);
      end if;
    end if;
  end if;

  -- Route deviation: distance from pickup→dropoff corridor
  select pickup_latitude as lat, pickup_longitude as lng into v_pickup from public.trips where id = p_trip_uuid;
  select dropoff_latitude as lat, dropoff_longitude as lng into v_dropoff from public.trips where id = p_trip_uuid;

  v_dist_to_corridor := public.haversine_km(v_pickup.lat, v_pickup.lng, p_latitude, p_longitude)
    + public.haversine_km(p_latitude, p_longitude, v_dropoff.lat, v_dropoff.lng)
    - public.haversine_km(v_pickup.lat, v_pickup.lng, v_dropoff.lat, v_dropoff.lng);

  if abs(v_dist_to_corridor) > v_deviation_km * 2
    and v_trip.status = 'in_progress'
    and not exists (
      select 1 from public.safety_incidents
      where trip_uuid = p_trip_uuid
        and trigger_type = 'route_deviation'
        and status not in ('resolved', 'false_alarm')
        and created_at > now() - interval '15 minutes'
    )
  then
    v_incident := public.trigger_safety_incident(
      p_trip_uuid, p_user_id, 'route_deviation', p_latitude, p_longitude,
      format('Off route by ~%.1f km', abs(v_dist_to_corridor))
    );
    return json_build_object('ok', true, 'trigger', 'route_deviation', 'incident_id', v_incident.id);
  end if;

  return json_build_object('ok', true, 'ping_id', v_ping_id);
end;
$$;

-- Dispatch operator actions
create or replace function public.dispatch_acknowledge_incident (
  p_incident_id uuid,
  p_operator_id uuid
)
returns public.safety_incidents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_incident public.safety_incidents;
begin
  update public.safety_incidents
  set status = 'dispatch_acknowledged', dispatch_operator_id = p_operator_id, updated_at = now()
  where id = p_incident_id
  returning * into v_incident;

  insert into public.dispatch_desk_events (incident_id, event_type, operator_id)
  values (p_incident_id, 'desk_notified', p_operator_id);

  return v_incident;
end;
$$;

create or replace function public.dispatch_record_voice_contact (p_incident_id uuid, p_operator_id uuid)
returns public.safety_incidents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_incident public.safety_incidents;
begin
  update public.safety_incidents
  set
    status = 'voice_contact_attempted',
    voice_contact_at = now(),
    dispatch_operator_id = p_operator_id,
    updated_at = now()
  where id = p_incident_id
  returning * into v_incident;

  insert into public.dispatch_desk_events (incident_id, event_type, operator_id)
  values (p_incident_id, 'voice_contact', p_operator_id);

  return v_incident;
end;
$$;

create or replace function public.dispatch_resolve_incident (
  p_incident_id uuid,
  p_operator_id uuid,
  p_notes text default null,
  p_false_alarm boolean default false
)
returns public.safety_incidents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_incident public.safety_incidents;
begin
  update public.safety_incidents
  set
    status = case when p_false_alarm then 'false_alarm' else 'resolved' end,
    resolved_at = now(),
    dispatch_operator_id = p_operator_id,
    dispatch_notes = p_notes,
    updated_at = now()
  where id = p_incident_id
  returning * into v_incident;

  insert into public.dispatch_desk_events (incident_id, event_type, operator_id, notes)
  values (p_incident_id, 'resolved', p_operator_id, p_notes);

  return v_incident;
end;
$$;

-- RLS
alter table public.safety_incidents enable row level security;
alter table public.trip_location_pings enable row level security;
alter table public.dispatch_desk_events enable row level security;
alter table public.proximity_alerts enable row level security;
alter table public.sms_outbox enable row level security;

create policy "Trip participants read own incidents"
on public.safety_incidents for select
using (
  triggered_by = auth.uid()
  or exists (select 1 from public.trips t where t.id = trip_uuid and (t.passenger_id = auth.uid() or t.driver_id = auth.uid()))
);

create policy "Authenticated read open incidents for dispatch"
on public.safety_incidents for select
using (true);

create policy "Users insert pings on own trips"
on public.trip_location_pings for insert
with check (
  auth.uid() = user_id
  and exists (
    select 1 from public.trips t
    where t.id = trip_uuid
      and (t.passenger_id = auth.uid() or t.driver_id = auth.uid())
  )
);

create policy "Trip participants read pings"
on public.trip_location_pings for select
using (
  exists (
    select 1 from public.trips t
    where t.id = trip_uuid
      and (t.passenger_id = auth.uid() or t.driver_id = auth.uid())
  )
);

create policy "Drivers read own proximity alerts"
on public.proximity_alerts for select
using (auth.uid() = driver_id);

create policy "Drivers update own proximity ack"
on public.proximity_alerts for update
using (auth.uid() = driver_id);

create policy "Dispatch read events"
on public.dispatch_desk_events for select
using (true);

grant execute on function public.trigger_safety_incident (uuid, uuid, text, float8, float8, text) to authenticated;
grant execute on function public.process_trip_location_ping (uuid, uuid, float8, float8, float8, float8) to authenticated;
grant execute on function public.escalate_sos_incident (uuid) to authenticated;
grant execute on function public.dispatch_acknowledge_incident (uuid, uuid) to authenticated;
grant execute on function public.dispatch_record_voice_contact (uuid, uuid) to authenticated;
grant execute on function public.dispatch_resolve_incident (uuid, uuid, text, boolean) to authenticated;

alter table public.safety_incidents replica identity full;
alter table public.proximity_alerts replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.safety_incidents;
  alter publication supabase_realtime add table public.proximity_alerts;
exception when others then null;
end;
$$;

-- ZENO Phase 5: Pre-integration M-Selen payments & reconciliation (Chapter 28)

-- Platform payment settings
create table if not exists public.platform_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value)
values
  ('zeno_mselen_number', '7420001'),
  ('payment_receiver_name', 'ZENO Payments'),
  ('payment_window_minutes', '15'),
  ('zeno_commission_rate', '0.10'),
  ('owner_split_rate', '0.36'),
  ('driver_split_rate', '0.54')
on conflict (key) do nothing;

-- Trip payment fields
alter table public.trips
add column if not exists payment_status text not null default 'unpaid' check (
  payment_status in ('unpaid', 'awaiting_review', 'paid', 'expired', 'disputed')
);

alter table public.trips
add column if not exists payment_due_at timestamptz;

alter table public.trips
add column if not exists paid_at timestamptz;

alter table public.trips
add column if not exists reconciliation_confidence text check (
  reconciliation_confidence in ('high', 'medium', 'low')
);

alter table public.trips
add column if not exists intended_payment_method text not null default 'm_selen' check (
  intended_payment_method in ('m_selen', 'cash')
);

create index if not exists trips_payment_status_idx on public.trips (payment_status);
create index if not exists trips_trip_id_payment_idx on public.trips (trip_id);

-- Centralized incoming M-Selen payments (manual pre-integration)
create table if not exists public.incoming_payments (
  id uuid primary key default gen_random_uuid(),
  payer_phone text,
  payer_name text,
  amount numeric(12, 2) not null,
  trip_reference text,
  mselen_transaction_id text,
  received_at timestamptz not null default now(),
  reconciliation_status text not null default 'unmatched' check (
    reconciliation_status in ('unmatched', 'matched', 'duplicate', 'flagged')
  ),
  matched_trip_uuid uuid references public.trips (id),
  confidence text check (confidence in ('high', 'medium', 'low')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists incoming_payments_reference_idx on public.incoming_payments (trip_reference);
create index if not exists incoming_payments_status_idx on public.incoming_payments (reconciliation_status);

-- Passenger "I Have Paid" claims
create table if not exists public.payment_claims (
  id uuid primary key default gen_random_uuid(),
  trip_uuid uuid not null references public.trips (id) on delete cascade,
  passenger_id uuid not null references public.profiles (id),
  trip_reference text not null,
  claimed_amount numeric(12, 2) not null,
  payer_phone text,
  is_third_party boolean not null default false,
  screenshot_url text,
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected', 'duplicate')
  ),
  created_at timestamptz not null default now()
);

create index if not exists payment_claims_trip_idx on public.payment_claims (trip_uuid);

-- Admin reconciliation review queue (medium/low confidence)
create table if not exists public.reconciliation_reviews (
  id uuid primary key default gen_random_uuid(),
  trip_uuid uuid not null references public.trips (id),
  incoming_payment_id uuid references public.incoming_payments (id),
  payment_claim_id uuid references public.payment_claims (id),
  confidence text not null check (confidence in ('medium', 'low')),
  reason text,
  status text not null default 'open' check (status in ('open', 'approved', 'rejected')),
  admin_notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Extend settlement ledger (Chapter 28.10)
alter table public.settlement_logs
add column if not exists dispute_flag boolean not null default false;

alter table public.settlement_logs
add column if not exists admin_action text;

alter table public.settlement_logs
add column if not exists incoming_payment_id uuid references public.incoming_payments (id);

-- Trip reference with service prefix (ZN / ZR / ZJ)
create or replace function public.generate_trip_id (p_prefix text default 'ZN')
returns text
language plpgsql
as $$
declare
  v_id text;
  v_prefix text;
begin
  v_prefix := upper(coalesce(nullif(trim(p_prefix), ''), 'ZN'));
  if v_prefix not in ('ZN', 'ZR', 'ZJ') then
    v_prefix := 'ZN';
  end if;

  loop
    v_id := v_prefix || '-' || lpad((floor(random() * 100000))::int::text, 5, '0');
    exit when not exists (select 1 from public.trips where trip_id = v_id);
  end loop;
  return v_id;
end;
$$;

-- Settings helper
create or replace function public.get_payment_settings ()
returns json
language sql
stable
as $$
  select json_build_object(
    'zeno_mselen_number', (select value from public.platform_settings where key = 'zeno_mselen_number'),
    'payment_receiver_name', (select value from public.platform_settings where key = 'payment_receiver_name'),
    'payment_window_minutes', (select value::int from public.platform_settings where key = 'payment_window_minutes')
  );
$$;

-- Set payment window when driver accepts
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
  v_window_min int;
begin
  perform public.rebroadcast_expired_trips();

  select value::int into v_window_min
  from public.platform_settings
  where key = 'payment_window_minutes';

  v_window_min := coalesce(v_window_min, 15);

  select * into v_trip from public.trips where id = p_trip_uuid for update;

  if not found then raise exception 'Trip not found'; end if;
  if v_trip.status <> 'broadcasting' or v_trip.driver_id is not null then
    raise exception 'Trip no longer available';
  end if;
  if v_trip.broadcast_expires_at < now() then
    raise exception 'Trip offer expired — wait for rebroadcast';
  end if;
  if not exists (
    select 1 from public.driver_profiles where user_id = p_driver_id and is_online = true
  ) then
    raise exception 'Driver must be online to accept trips';
  end if;

  update public.trips
  set
    driver_id = p_driver_id,
    vehicle_plate = coalesce(p_vehicle_plate, vehicle_plate),
    status = 'accepted',
    accepted_at = now(),
    payment_status = case when intended_payment_method = 'cash' then 'paid' else 'unpaid' end,
    payment_due_at = case
      when intended_payment_method = 'cash' then null
      else now() + (v_window_min || ' minutes')::interval
    end,
    paid_at = case when intended_payment_method = 'cash' then now() else null end,
    updated_at = now()
  where id = p_trip_uuid
  returning * into v_trip;

  return v_trip;
end;
$$;

-- Core: mark trip paid and record ledger entry (settlement on complete for trip finish)
create or replace function public.mark_trip_paid (
  p_trip_uuid uuid,
  p_incoming_payment_id uuid,
  p_confidence text,
  p_claim_id uuid default null
)
returns public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_uuid for update;

  if not found then raise exception 'Trip not found'; end if;
  if v_trip.payment_status = 'paid' then raise exception 'Trip already paid'; end if;

  update public.trips
  set
    payment_status = 'paid',
    paid_at = now(),
    payment_method = 'm_selen',
    reconciliation_confidence = p_confidence,
    updated_at = now()
  where id = p_trip_uuid
  returning * into v_trip;

  if p_incoming_payment_id is not null then
    update public.incoming_payments
    set
      reconciliation_status = 'matched',
      matched_trip_uuid = p_trip_uuid,
      confidence = p_confidence
    where id = p_incoming_payment_id;
  end if;

  if p_claim_id is not null then
    update public.payment_claims set status = 'approved' where id = p_claim_id;
  end if;

  return v_trip;
end;
$$;

-- Reconciliation engine (Chapter 28.5–28.6)
create or replace function public.reconcile_incoming_payment (p_incoming_payment_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.incoming_payments;
  v_trip public.trips;
  v_passenger_phone text;
  v_confidence text;
  v_window interval;
begin
  select * into v_pay from public.incoming_payments where id = p_incoming_payment_id for update;

  if not found then return json_build_object('success', false, 'error', 'Payment not found'); end if;
  if v_pay.reconciliation_status <> 'unmatched' then
    return json_build_object('success', false, 'error', 'Payment already processed');
  end if;

  -- Primary: trip reference match
  if v_pay.trip_reference is not null then
    select t.* into v_trip
    from public.trips t
    where t.trip_id = v_pay.trip_reference
      and t.payment_status = 'unpaid'
      and t.status in ('accepted', 'in_progress')
    limit 1;

    if found then
      select phone into v_passenger_phone from public.profiles where id = v_trip.passenger_id;

      if v_pay.amount = v_trip.fare_amount
        and (v_pay.payer_phone is null or v_passenger_phone is null or v_pay.payer_phone = v_passenger_phone)
        and (v_trip.payment_due_at is null or v_pay.received_at <= v_trip.payment_due_at + interval '30 minutes')
      then
        v_confidence := 'high';
        perform public.mark_trip_paid(v_trip.id, p_incoming_payment_id, v_confidence, null);
        return json_build_object(
          'success', true,
          'confidence', v_confidence,
          'trip_id', v_trip.trip_id,
          'trip_uuid', v_trip.id
        );
      end if;
    end if;
  end if;

  -- Fallback matching (Chapter 28.6)
  select t.* into v_trip
  from public.trips t
  join public.profiles p on p.id = t.passenger_id
  where t.payment_status = 'unpaid'
    and t.status in ('accepted', 'in_progress')
    and t.fare_amount = v_pay.amount
    and t.created_at >= now() - interval '2 hours'
    and (v_pay.payer_phone is null or p.phone = v_pay.payer_phone)
  order by abs(extract(epoch from (v_pay.received_at - t.created_at)))
  limit 1;

  if found then
    if v_pay.trip_reference is not null then
      v_confidence := 'medium';
      insert into public.reconciliation_reviews (trip_uuid, incoming_payment_id, confidence, reason)
      values (v_trip.id, p_incoming_payment_id, 'medium', 'Reference mismatch — amount and phone matched');
      update public.trips set payment_status = 'awaiting_review', updated_at = now() where id = v_trip.id;
      update public.incoming_payments set reconciliation_status = 'flagged', confidence = 'medium' where id = p_incoming_payment_id;
      return json_build_object('success', false, 'confidence', 'medium', 'review', true, 'trip_id', v_trip.trip_id);
    else
      v_confidence := 'high';
      perform public.mark_trip_paid(v_trip.id, p_incoming_payment_id, v_confidence, null);
      return json_build_object('success', true, 'confidence', v_confidence, 'trip_id', v_trip.trip_id);
    end if;
  end if;

  update public.incoming_payments set reconciliation_status = 'flagged', confidence = 'low' where id = p_incoming_payment_id;
  return json_build_object('success', false, 'confidence', 'low', 'error', 'No matching trip');
end;
$$;

-- Passenger submits "I Have Paid"
create or replace function public.submit_payment_claim (
  p_trip_uuid uuid,
  p_passenger_id uuid,
  p_payer_phone text default null,
  p_is_third_party boolean default false,
  p_screenshot_url text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
  v_claim public.payment_claims;
  v_incoming public.incoming_payments;
  v_result json;
  v_dup int;
begin
  select * into v_trip from public.trips where id = p_trip_uuid and passenger_id = p_passenger_id;

  if not found then raise exception 'Trip not found'; end if;
  if v_trip.payment_status = 'paid' then
    return json_build_object('success', true, 'already_paid', true, 'trip_id', v_trip.trip_id);
  end if;
  if v_trip.payment_due_at is not null and now() > v_trip.payment_due_at then
    update public.trips set payment_status = 'expired', updated_at = now() where id = p_trip_uuid;
    raise exception 'Payment window expired';
  end if;

  select count(*) into v_dup
  from public.payment_claims
  where trip_uuid = p_trip_uuid and status in ('pending', 'approved');

  if v_dup > 0 then
    raise exception 'Duplicate payment claim — already submitted';
  end if;

  insert into public.payment_claims (
    trip_uuid, passenger_id, trip_reference, claimed_amount,
    payer_phone, is_third_party, screenshot_url, status
  )
  values (
    p_trip_uuid, p_passenger_id, v_trip.trip_id, v_trip.fare_amount,
    p_payer_phone, p_is_third_party, p_screenshot_url, 'pending'
  )
  returning * into v_claim;

  -- Try to match existing unmatched incoming payment with same reference
  select * into v_incoming
  from public.incoming_payments
  where reconciliation_status = 'unmatched'
    and trip_reference = v_trip.trip_id
    and amount = v_trip.fare_amount
  order by received_at desc
  limit 1;

  if found then
    v_result := public.reconcile_incoming_payment(v_incoming.id);
    return v_result || json_build_object('claim_id', v_claim.id);
  end if;

  if p_is_third_party then
    insert into public.reconciliation_reviews (trip_uuid, payment_claim_id, confidence, reason)
    values (p_trip_uuid, v_claim.id, 'medium', 'Third-party payment — manual verification');
    update public.trips set payment_status = 'awaiting_review', updated_at = now() where id = p_trip_uuid;
    return json_build_object('success', false, 'awaiting_review', true, 'trip_id', v_trip.trip_id);
  end if;

  return json_build_object(
    'success', false,
    'pending', true,
    'message', 'Payment claim recorded. Awaiting M-Selen confirmation.',
    'trip_id', v_trip.trip_id
  );
end;
$$;

-- Record centralized incoming payment (ops / simulator)
create or replace function public.record_incoming_payment (
  p_amount numeric,
  p_trip_reference text default null,
  p_payer_phone text default null,
  p_payer_name text default null,
  p_mselen_transaction_id text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.incoming_payments;
  v_result json;
begin
  if p_amount <= 0 then raise exception 'Invalid amount'; end if;

  insert into public.incoming_payments (
    amount, trip_reference, payer_phone, payer_name, mselen_transaction_id
  )
  values (p_amount, p_trip_reference, p_payer_phone, p_payer_name, p_mselen_transaction_id)
  returning * into v_pay;

  v_result := public.reconcile_incoming_payment(v_pay.id);
  return v_result || json_build_object('incoming_payment_id', v_pay.id);
end;
$$;

-- Complete trip: M-Selen requires paid; cash marks paid on complete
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

  select * into v_trip from public.trips where id = p_trip_uuid for update;

  if not found then raise exception 'Trip not found'; end if;

  if p_payment_method = 'm_selen' and v_trip.payment_status <> 'paid' then
    raise exception 'M-Selen payment not confirmed. Passenger must pay before completing.';
  end if;

  update public.trips
  set
    status = 'completed',
    payment_method = p_payment_method,
    payment_status = 'paid',
    completed_at = now(),
    paid_at = coalesce(paid_at, now()),
    trip_duration_minutes = coalesce(
      trip_duration_minutes,
      greatest(1, extract(epoch from (now() - coalesce(accepted_at, created_at)))::int / 60)
    ),
    updated_at = now()
  where id = p_trip_uuid and status in ('accepted', 'in_progress')
  returning * into v_trip;

  if not found then raise exception 'Trip not found or cannot be completed'; end if;

  perform public.apply_trip_settlement(v_trip, p_payment_method);

  return v_trip;
end;
$$;

-- Cash paid by driver during active trip (Chapter 28.8)
create or replace function public.mark_cash_payment (
  p_trip_uuid uuid,
  p_driver_id uuid
)
returns public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
begin
  update public.trips
  set
    payment_status = 'paid',
    payment_method = 'cash',
    paid_at = now(),
    intended_payment_method = 'cash',
    updated_at = now()
  where
    id = p_trip_uuid
    and driver_id = p_driver_id
    and status in ('accepted', 'in_progress')
  returning * into v_trip;

  if not found then raise exception 'Trip not found'; end if;

  return v_trip;
end;
$$;

-- RLS
alter table public.platform_settings enable row level security;
alter table public.incoming_payments enable row level security;
alter table public.payment_claims enable row level security;
alter table public.reconciliation_reviews enable row level security;

create policy "Anyone reads platform settings"
on public.platform_settings for select using (true);

create policy "Passengers read own payment claims"
on public.payment_claims for select using (auth.uid () = passenger_id);

create policy "Passengers insert own payment claims"
on public.payment_claims for insert with check (auth.uid () = passenger_id);

create policy "Passengers read own trip payments via trips"
on public.incoming_payments for select using (
  exists (
    select 1 from public.trips t
    where t.id = incoming_payments.matched_trip_uuid
      and t.passenger_id = auth.uid ()
  )
);

grant execute on function public.get_payment_settings () to authenticated;
grant execute on function public.submit_payment_claim (uuid, uuid, text, boolean, text) to authenticated;
grant execute on function public.record_incoming_payment (numeric, text, text, text, text) to authenticated;
grant execute on function public.reconcile_incoming_payment (uuid) to authenticated;
grant execute on function public.mark_cash_payment (uuid, uuid) to authenticated;

alter table public.incoming_payments replica identity full;
alter table public.payment_claims replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.trips;
exception when others then null;
end;
$$;

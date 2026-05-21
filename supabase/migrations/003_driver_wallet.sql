-- ZENO Phase 4: Driver wallet, settlements, online gate (Chapters 5, 7, 8)

create table if not exists public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  available_balance numeric(12, 2) not null default 0,
  pending_balance numeric(12, 2) not null default 0,
  frozen_balance numeric(12, 2) not null default 0,
  prepaid_balance numeric(12, 2) not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  trip_id uuid references public.trips (id),
  txn_type text not null check (
    txn_type in (
      'top_up',
      'trip_earning',
      'commission',
      'owner_split',
      'cash_deduction',
      'settlement',
      'dispute_hold'
    )
  ),
  amount numeric(12, 2) not null,
  payment_method text check (payment_method in ('m_selen', 'cash')),
  description text,
  created_at timestamptz not null default now()
);

create index if not exists wallet_transactions_user_idx on public.wallet_transactions (user_id, created_at desc);

create table if not exists public.settlement_logs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  trip_reference text not null,
  passenger_id uuid not null references public.profiles (id),
  driver_id uuid references public.profiles (id),
  fare_amount numeric(12, 2) not null,
  commission_amount numeric(12, 2) not null,
  owner_split_amount numeric(12, 2) not null,
  driver_split_amount numeric(12, 2) not null,
  payment_method text not null,
  reconciliation_status text not null default 'settled' check (
    reconciliation_status in ('settled', 'pending', 'disputed', 'frozen')
  ),
  created_at timestamptz not null default now()
);

create index if not exists settlement_logs_trip_idx on public.settlement_logs (trip_id);

-- Ensure wallet exists for user
create or replace function public.ensure_wallet (p_user_id uuid)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets;
begin
  insert into public.wallets (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_wallet from public.wallets where user_id = p_user_id;
  return v_wallet;
end;
$$;

-- MVP top-up (sandbox / pilot)
create or replace function public.top_up_wallet (
  p_user_id uuid,
  p_amount numeric,
  p_target text default 'available'
)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets;
begin
  if p_amount <= 0 then
    raise exception 'Amount must be positive';
  end if;

  v_wallet := public.ensure_wallet(p_user_id);

  if p_target = 'prepaid' then
    update public.wallets
    set prepaid_balance = prepaid_balance + p_amount, updated_at = now()
    where user_id = p_user_id;
  else
    update public.wallets
    set available_balance = available_balance + p_amount, updated_at = now()
    where user_id = p_user_id;
  end if;

  insert into public.wallet_transactions (user_id, txn_type, amount, description)
  values (p_user_id, 'top_up', p_amount, 'Wallet top-up');

  select * into v_wallet from public.wallets where user_id = p_user_id;
  return v_wallet;
end;
$$;

-- Online toggle with SBD 20 minimum (Chapter 5.3)
create or replace function public.set_driver_online (
  p_driver_id uuid,
  p_is_online boolean
)
returns public.driver_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_driver public.driver_profiles;
  v_wallet public.wallets;
  v_spendable numeric;
begin
  if p_is_online then
    v_wallet := public.ensure_wallet(p_driver_id);
    v_spendable := v_wallet.available_balance + v_wallet.prepaid_balance;

    if v_spendable < 20 then
      raise exception 'Minimum wallet balance of SBD 20 required to go online. Top up your ZENO wallet.';
    end if;
  end if;

  update public.driver_profiles
  set is_online = p_is_online, updated_at = now()
  where user_id = p_driver_id
  returning * into v_driver;

  if not found then
    raise exception 'Driver profile not found';
  end if;

  return v_driver;
end;
$$;

-- Start navigation (edge-capable active trip)
create or replace function public.start_trip (p_trip_uuid uuid, p_driver_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
begin
  update public.trips
  set status = 'in_progress', updated_at = now()
  where
    id = p_trip_uuid
    and driver_id = p_driver_id
    and status = 'accepted'
  returning * into v_trip;

  if not found then
    raise exception 'Trip not found or cannot start';
  end if;

  return v_trip;
end;
$$;

-- Apply ZenoRide settlement on trip complete (Chapter 7–8)
create or replace function public.apply_trip_settlement (
  p_trip public.trips,
  p_payment_method text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_commission numeric;
  v_owner_split numeric;
  v_driver_split numeric;
  v_wallet public.wallets;
begin
  v_commission := round(p_trip.fare_amount * 0.10, 2);
  v_owner_split := round(p_trip.fare_amount * 0.36, 2);
  v_driver_split := round(p_trip.fare_amount * 0.54, 2);

  insert into public.settlement_logs (
    trip_id,
    trip_reference,
    passenger_id,
    driver_id,
    fare_amount,
    commission_amount,
    owner_split_amount,
    driver_split_amount,
    payment_method
  )
  values (
    p_trip.id,
    p_trip.trip_id,
    p_trip.passenger_id,
    p_trip.driver_id,
    p_trip.fare_amount,
    v_commission,
    v_owner_split,
    v_driver_split,
    p_payment_method
  );

  v_wallet := public.ensure_wallet(p_trip.driver_id);

  if p_payment_method = 'm_selen' then
    update public.wallets
    set
      available_balance = available_balance + v_driver_split,
      updated_at = now()
    where user_id = p_trip.driver_id;

    insert into public.wallet_transactions (user_id, trip_id, txn_type, amount, payment_method, description)
    values (
      p_trip.driver_id,
      p_trip.id,
      'trip_earning',
      v_driver_split,
      'm_selen',
      'M-Selen trip earning'
    );
  else
    if v_wallet.prepaid_balance < (v_commission + v_owner_split) then
      update public.wallets
      set frozen_balance = frozen_balance + p_trip.fare_amount, updated_at = now()
      where user_id = p_trip.driver_id;

      update public.settlement_logs
      set reconciliation_status = 'disputed'
      where trip_id = p_trip.id;

      return;
    end if;

    update public.wallets
    set
      prepaid_balance = prepaid_balance - v_commission - v_owner_split,
      updated_at = now()
    where user_id = p_trip.driver_id;

    insert into public.wallet_transactions (user_id, trip_id, txn_type, amount, payment_method, description)
    values (
      p_trip.driver_id,
      p_trip.id,
      'cash_deduction',
      -(v_commission + v_owner_split),
      'cash',
      'Cash trip commission + owner split'
    );
  end if;
end;
$$;

-- Replace complete_trip to include settlement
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

  perform public.apply_trip_settlement(v_trip, p_payment_method);

  return v_trip;
end;
$$;

-- Driver earnings summary
create or replace function public.get_driver_earnings (p_driver_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_m_selen numeric;
  v_cash numeric;
  v_today numeric;
  v_pending int;
begin
  select coalesce(sum(fare_amount), 0) into v_m_selen
  from public.trips
  where driver_id = p_driver_id
    and status = 'completed'
    and payment_method = 'm_selen';

  select coalesce(sum(fare_amount), 0) into v_cash
  from public.trips
  where driver_id = p_driver_id
    and status = 'completed'
    and payment_method = 'cash';

  select coalesce(sum(fare_amount), 0) into v_today
  from public.trips
  where driver_id = p_driver_id
    and status = 'completed'
    and completed_at >= date_trunc('day', now());

  select count(*)::int into v_pending
  from public.settlement_logs
  where driver_id = p_driver_id
    and reconciliation_status = 'pending';

  return json_build_object(
    'm_selen_total', v_m_selen,
    'cash_total', v_cash,
    'today_total', v_today,
    'pending_settlements', v_pending
  );
end;
$$;

-- RLS
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.settlement_logs enable row level security;

create policy "Users read own wallet"
on public.wallets for select
using (auth.uid () = user_id);

create policy "Users read own wallet txns"
on public.wallet_transactions for select
using (auth.uid () = user_id);

create policy "Drivers read own settlements"
on public.settlement_logs for select
using (auth.uid () = driver_id);

grant execute on function public.ensure_wallet (uuid) to authenticated;
grant execute on function public.top_up_wallet (uuid, numeric, text) to authenticated;
grant execute on function public.set_driver_online (uuid, boolean) to authenticated;
grant execute on function public.start_trip (uuid, uuid) to authenticated;
grant execute on function public.get_driver_earnings (uuid) to authenticated;

-- Realtime wallets
alter table public.wallets replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.wallets;
exception
  when others then null;
end;
$$;

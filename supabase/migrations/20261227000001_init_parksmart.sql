-- =============================================================================
-- ParkSmart Smart Parking Management System
-- Initial Schema Migration: Tables, Constraints, Overlap Prevention, RLS,
-- Atomic Booking RPC, Admin IoT Simulation RPC & Realtime Publication
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- -----------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  phone text,
  role text not null default 'driver' check (role in ('driver', 'admin')),
  default_vehicle_type text not null default 'car' check (default_vehicle_type in ('car', 'ev', 'suv', 'motorcycle')),
  default_vehicle_plate text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Security-definer helper avoids RLS recursion when checking admin role
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Prevent non-admin users from escalating their own role
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only administrators can change user roles.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_role_escalation on public.profiles;
create trigger trg_profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- Auto-create driver profile on signup (never trusts client metadata for role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'Driver'), '@', 1)),
    'driver'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. PARKING LOCATIONS
-- -----------------------------------------------------------------------------
create table if not exists public.parking_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) >= 2),
  address text not null check (length(trim(address)) >= 4),
  city text not null default 'Bengaluru',
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  total_slots integer not null default 0 check (total_slots >= 0),
  hourly_rate numeric(10, 2) not null check (hourly_rate >= 0),
  operating_hours text not null default '24/7',
  amenities text[] not null default '{}',
  vehicle_types text[] not null default array['car', 'ev', 'motorcycle']::text[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_parking_locations_active on public.parking_locations (is_active);
create index if not exists idx_parking_locations_coords on public.parking_locations (latitude, longitude);

-- -----------------------------------------------------------------------------
-- 3. PARKING SLOTS
-- -----------------------------------------------------------------------------
create table if not exists public.parking_slots (
  id uuid primary key default gen_random_uuid(),
  parking_location_id uuid not null references public.parking_locations(id) on delete cascade,
  slot_number text not null,
  zone text not null default 'A',
  floor integer not null default 1,
  vehicle_type text not null default 'car' check (vehicle_type in ('car', 'ev', 'suv', 'motorcycle')),
  status text not null default 'available' check (status in ('available', 'occupied', 'reserved', 'maintenance')),
  is_simulated boolean not null default true,
  last_sensor_update timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (parking_location_id, slot_number)
);

create index if not exists idx_parking_slots_location on public.parking_slots (parking_location_id);
create index if not exists idx_parking_slots_status on public.parking_slots (status);

-- -----------------------------------------------------------------------------
-- 4. BOOKINGS (with database-level overlap exclusion constraint)
-- -----------------------------------------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parking_location_id uuid not null references public.parking_locations(id) on delete restrict,
  parking_slot_id uuid not null references public.parking_slots(id) on delete restrict,
  vehicle_type text not null default 'car' check (vehicle_type in ('car', 'ev', 'suv', 'motorcycle')),
  vehicle_plate text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  booking_status text not null default 'confirmed' check (booking_status in ('pending', 'confirmed', 'active', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_bookings_time_range check (end_time > start_time),
  constraint no_overlapping_active_bookings
    exclude using gist (
      parking_slot_id with =,
      tstzrange(start_time, end_time, '[)') with &&
    )
    where (booking_status in ('pending', 'confirmed', 'active'))
);

create index if not exists idx_bookings_user on public.bookings (user_id, created_at desc);
create index if not exists idx_bookings_location on public.bookings (parking_location_id);
create index if not exists idx_bookings_slot on public.bookings (parking_slot_id);
create index if not exists idx_bookings_status on public.bookings (booking_status);
create index if not exists idx_bookings_timerange on public.bookings (start_time, end_time);

-- -----------------------------------------------------------------------------
-- 5. PAYMENTS
-- -----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0),
  currency text not null default 'INR',
  payment_method text not null default 'simulated_upi_card',
  payment_status text not null default 'paid' check (payment_status in ('pending', 'paid', 'refunded', 'failed')),
  transaction_ref text not null default ('PS-' || upper(substr(md5(gen_random_uuid()::text), 1, 10))),
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_booking on public.payments (booking_id);
create index if not exists idx_payments_user on public.payments (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 6. SENSOR EVENTS (Explicitly Simulated IoT Occupancy Audit Trail)
-- -----------------------------------------------------------------------------
create table if not exists public.sensor_events (
  id uuid primary key default gen_random_uuid(),
  parking_location_id uuid not null references public.parking_locations(id) on delete cascade,
  parking_slot_id uuid not null references public.parking_slots(id) on delete cascade,
  previous_status text,
  new_status text not null check (new_status in ('available', 'occupied', 'reserved', 'maintenance')),
  source text not null default 'simulated_iot' check (source in ('simulated_iot', 'booking_system', 'admin_override')),
  triggered_by uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{"simulated": true, "notice": "Simulated software sensor reading"}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_sensor_events_location on public.sensor_events (parking_location_id, created_at desc);
create index if not exists idx_sensor_events_slot on public.sensor_events (parking_slot_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 7. UPDATED_AT TRIGGERS
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_locations_updated_at on public.parking_locations;
create trigger trg_locations_updated_at before update on public.parking_locations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. ATOMIC BOOKING RPC (Server-side pricing + row lock + overlap safety)
-- -----------------------------------------------------------------------------
create or replace function public.create_booking_atomic(
  p_parking_location_id uuid,
  p_parking_slot_id uuid,
  p_start_time timestamptz,
  p_end_time timestamptz,
  p_vehicle_type text default 'car',
  p_vehicle_plate text default null,
  p_payment_method text default 'simulated_upi_card'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_location public.parking_locations%rowtype;
  v_slot public.parking_slots%rowtype;
  v_duration_hours numeric;
  v_total_amount numeric(10, 2);
  v_booking public.bookings%rowtype;
  v_payment public.payments%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required to create a booking.';
  end if;

  if p_end_time <= p_start_time then
    raise exception 'Exit time must be after entry time.';
  end if;

  if p_end_time - p_start_time > interval '72 hours' then
    raise exception 'Single reservations cannot exceed 72 hours.';
  end if;

  select * into v_location
  from public.parking_locations
  where id = p_parking_location_id and is_active = true;

  if not found then
    raise exception 'Parking location not found or inactive.';
  end if;

  -- Lock the target slot row to serialize concurrent booking checks
  select * into v_slot
  from public.parking_slots
  where id = p_parking_slot_id
    and parking_location_id = p_parking_location_id
  for update;

  if not found then
    raise exception 'Selected parking bay does not exist at this location.';
  end if;

  if v_slot.status = 'maintenance' then
    raise exception 'Selected parking bay is currently under maintenance.';
  end if;

  -- Explicit overlap check (backed by GiST exclusion constraint no_overlapping_active_bookings)
  if exists (
    select 1 from public.bookings
    where parking_slot_id = p_parking_slot_id
      and booking_status in ('pending', 'confirmed', 'active')
      and tstzrange(start_time, end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  ) then
    raise exception 'This bay is already reserved for the selected time window. Please choose another bay or time.';
  end if;

  -- Always compute total amount server-side (ceil to 30-min increments, minimum 1 hr)
  v_duration_hours := greatest(1, ceil(extract(epoch from (p_end_time - p_start_time)) / 1800.0) / 2.0);
  v_total_amount := round(v_duration_hours * v_location.hourly_rate, 2);

  insert into public.bookings (
    user_id,
    parking_location_id,
    parking_slot_id,
    vehicle_type,
    vehicle_plate,
    start_time,
    end_time,
    total_amount,
    booking_status
  ) values (
    v_user_id,
    p_parking_location_id,
    p_parking_slot_id,
    coalesce(nullif(p_vehicle_type, ''), 'car'),
    nullif(upper(trim(coalesce(p_vehicle_plate, ''))), ''),
    p_start_time,
    p_end_time,
    v_total_amount,
    case when p_start_time <= now() + interval '15 minutes' then 'active' else 'confirmed' end
  )
  returning * into v_booking;

  insert into public.payments (
    booking_id,
    user_id,
    amount,
    currency,
    payment_method,
    payment_status
  ) values (
    v_booking.id,
    v_user_id,
    v_total_amount,
    'INR',
    coalesce(nullif(p_payment_method, ''), 'simulated_upi_card'),
    'paid'
  )
  returning * into v_payment;

  -- Mark slot reserved if booking starts within the next 2 hours and bay is currently available
  if v_slot.status = 'available' and p_start_time <= now() + interval '2 hours' then
    update public.parking_slots
    set status = 'reserved', last_sensor_update = now()
    where id = v_slot.id;

    insert into public.sensor_events (
      parking_location_id, parking_slot_id, previous_status, new_status, source, triggered_by, metadata
    ) values (
      p_parking_location_id,
      v_slot.id,
      v_slot.status,
      'reserved',
      'booking_system',
      v_user_id,
      jsonb_build_object('booking_id', v_booking.id, 'simulated', true)
    );
  end if;

  return jsonb_build_object(
    'booking', to_jsonb(v_booking),
    'payment', to_jsonb(v_payment)
  );
exception
  when exclusion_violation then
    raise exception 'This bay was just booked by another driver for the selected time. Please select a different bay.';
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. CANCEL BOOKING RPC
-- -----------------------------------------------------------------------------
create or replace function public.cancel_booking(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking public.bookings%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'Booking not found.';
  end if;

  if v_booking.user_id <> v_user_id and not public.is_admin() then
    raise exception 'You do not have permission to cancel this booking.';
  end if;

  if v_booking.booking_status in ('cancelled', 'completed') then
    raise exception 'This booking can no longer be cancelled.';
  end if;

  update public.bookings
  set booking_status = 'cancelled', updated_at = now()
  where id = p_booking_id
  returning * into v_booking;

  update public.payments
  set payment_status = 'refunded'
  where booking_id = p_booking_id and payment_status = 'paid';

  -- Release reserved slot if no other active booking covers it right now
  if not exists (
    select 1 from public.bookings
    where parking_slot_id = v_booking.parking_slot_id
      and id <> v_booking.id
      and booking_status in ('confirmed', 'active')
      and start_time <= now() + interval '2 hours'
      and end_time > now()
  ) then
    update public.parking_slots
    set status = 'available', last_sensor_update = now()
    where id = v_booking.parking_slot_id and status = 'reserved';
  end if;

  return to_jsonb(v_booking);
end;
$$;

-- -----------------------------------------------------------------------------
-- 10. ADMIN-ONLY SIMULATED IOT OCCUPANCY RPC
-- -----------------------------------------------------------------------------
create or replace function public.simulate_slot_occupancy(
  p_slot_id uuid,
  p_new_status text,
  p_note text default 'Manual simulated IoT sensor event'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot public.parking_slots%rowtype;
  v_prev text;
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: only administrators can trigger simulated sensor updates.';
  end if;

  if p_new_status not in ('available', 'occupied', 'reserved', 'maintenance') then
    raise exception 'Invalid slot status.';
  end if;

  select * into v_slot from public.parking_slots where id = p_slot_id for update;
  if not found then
    raise exception 'Parking slot not found.';
  end if;

  v_prev := v_slot.status;

  update public.parking_slots
  set status = p_new_status, is_simulated = true, last_sensor_update = now()
  where id = p_slot_id
  returning * into v_slot;

  insert into public.sensor_events (
    parking_location_id, parking_slot_id, previous_status, new_status, source, triggered_by, metadata
  ) values (
    v_slot.parking_location_id,
    v_slot.id,
    v_prev,
    p_new_status,
    'simulated_iot',
    auth.uid(),
    jsonb_build_object('simulated', true, 'note', p_note)
  );

  return to_jsonb(v_slot);
end;
$$;

-- Admin-only bulk pulse simulation for a location
create or replace function public.simulate_location_pulse(
  p_location_id uuid,
  p_changes integer default 2
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec record;
  v_next text;
  v_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: admin access required for occupancy simulation.';
  end if;

  for v_rec in
    select * from public.parking_slots
    where parking_location_id = p_location_id
      and status in ('available', 'occupied')
    order by random()
    limit greatest(1, least(p_changes, 12))
  loop
    v_next := case when v_rec.status = 'available' then 'occupied' else 'available' end;

    update public.parking_slots
    set status = v_next, is_simulated = true, last_sensor_update = now()
    where id = v_rec.id;

    insert into public.sensor_events (
      parking_location_id, parking_slot_id, previous_status, new_status, source, triggered_by, metadata
    ) values (
      p_location_id,
      v_rec.id,
      v_rec.status,
      v_next,
      'simulated_iot',
      auth.uid(),
      jsonb_build_object('simulated', true, 'trigger', 'location_pulse')
    );

    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('updated_slots', v_count, 'simulated', true);
end;
$$;

-- -----------------------------------------------------------------------------
-- 11. ROW LEVEL SECURITY POLICIES
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.parking_locations enable row level security;
alter table public.parking_slots enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.sensor_events enable row level security;

-- profiles
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- parking_locations
drop policy if exists "Public can view active parking locations" on public.parking_locations;
create policy "Public can view active parking locations"
  on public.parking_locations for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins can insert parking locations" on public.parking_locations;
create policy "Admins can insert parking locations"
  on public.parking_locations for insert
  with check (public.is_admin());

drop policy if exists "Admins can update parking locations" on public.parking_locations;
create policy "Admins can update parking locations"
  on public.parking_locations for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete parking locations" on public.parking_locations;
create policy "Admins can delete parking locations"
  on public.parking_locations for delete
  using (public.is_admin());

-- parking_slots
drop policy if exists "Public can view slots of active locations" on public.parking_slots;
create policy "Public can view slots of active locations"
  on public.parking_slots for select
  using (
    exists (
      select 1 from public.parking_locations loc
      where loc.id = parking_location_id and (loc.is_active = true or public.is_admin())
    )
  );

drop policy if exists "Admins can manage parking slots" on public.parking_slots;
create policy "Admins can manage parking slots"
  on public.parking_slots for all
  using (public.is_admin())
  with check (public.is_admin());

-- bookings (writes go through create_booking_atomic & cancel_booking RPCs for server-side pricing)
drop policy if exists "Users can view own bookings" on public.bookings;
create policy "Users can view own bookings"
  on public.bookings for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can create own bookings" on public.bookings;
drop policy if exists "Users or admins can update bookings" on public.bookings;
create policy "Admins can insert bookings"
  on public.bookings for insert
  with check (public.is_admin());

create policy "Admins can update bookings"
  on public.bookings for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete bookings" on public.bookings;
create policy "Admins can delete bookings"
  on public.bookings for delete
  using (public.is_admin());

-- payments
drop policy if exists "Users can view own payments" on public.payments;
create policy "Users can view own payments"
  on public.payments for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins can manage payments" on public.payments;
create policy "Admins can manage payments"
  on public.payments for all
  using (public.is_admin())
  with check (public.is_admin());

-- sensor_events
drop policy if exists "Admins can view sensor events" on public.sensor_events;
create policy "Admins can view sensor events"
  on public.sensor_events for select
  using (public.is_admin());

drop policy if exists "Admins can insert sensor events" on public.sensor_events;
create policy "Admins can insert sensor events"
  on public.sensor_events for insert
  with check (public.is_admin());

-- Grant RPC execution rights safely
grant execute on function public.create_booking_atomic(uuid, uuid, timestamptz, timestamptz, text, text, text) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.simulate_slot_occupancy(uuid, text, text) to authenticated;
grant execute on function public.simulate_location_pulse(uuid, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 12. REALTIME PUBLICATION
-- -----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.parking_slots;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.parking_locations;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null;
end $$;

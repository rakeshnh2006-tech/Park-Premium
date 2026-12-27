-- =============================================================================
-- ParkSmart Demonstration Seed Data (Safe to run once after init migration)
-- All occupancy readings are explicitly flagged as SIMULATED SOFTWARE DATA.
-- =============================================================================

insert into public.parking_locations
  (id, name, address, city, latitude, longitude, total_slots, hourly_rate, operating_hours, amenities, vehicle_types, is_active)
values
  ('11111111-1111-4111-8111-000000000001', 'MG Road Metro Plaza', '14 Mahatma Gandhi Road, Near Trinity Circle', 'Bengaluru', 12.9746, 77.6094, 24, 60.00, '24/7', array['EV Charging', 'CCTV (Simulated)', 'Covered', 'Lift'], array['car', 'ev', 'suv', 'motorcycle'], true),
  ('11111111-1111-4111-8111-000000000002', 'Indiranagar 100ft Hub', '742 100 Feet Road, HAL 2nd Stage', 'Bengaluru', 12.9719, 77.6412, 18, 80.00, '06:00 - 23:30', array['EV Charging', 'Covered', 'Valet'], array['car', 'ev', 'motorcycle'], true),
  ('11111111-1111-4111-8111-000000000003', 'Church Street Central', '28 Church Street, Shanthala Nagar', 'Bengaluru', 12.9752, 77.6042, 16, 100.00, '07:00 - 01:00', array['CCTV (Simulated)', 'Covered', 'Security'], array['car', 'motorcycle'], true),
  ('11111111-1111-4111-8111-000000000004', 'Koramangala Nexus Deck', '80 Feet Road, 4th Block Koramangala', 'Bengaluru', 12.9352, 77.6245, 24, 50.00, '24/7', array['EV Charging', 'Covered', 'Accessible'], array['car', 'ev', 'suv', 'motorcycle'], true),
  ('11111111-1111-4111-8111-000000000005', 'UB City Executive Garage', '24 Vittal Mallya Road, Ashok Nagar', 'Bengaluru', 12.9716, 77.5960, 16, 120.00, '24/7', array['EV Charging', 'Valet', 'Covered', 'Wash'], array['car', 'ev', 'suv'], true),
  ('11111111-1111-4111-8111-000000000006', 'Richmond Circle Park', '65 Richmond Road, Langford Town', 'Bengaluru', 12.9660, 77.6010, 16, 40.00, '06:00 - 22:00', array['Open Air', 'Security'], array['car', 'suv', 'motorcycle'], true),
  ('11111111-1111-4111-8111-000000000007', 'Jayanagar 4th Block Lot', '11th Main Road, 4th Block Jayanagar', 'Bengaluru', 12.9299, 77.5838, 16, 35.00, '06:00 - 23:00', array['Covered', 'Accessible'], array['car', 'motorcycle'], true),
  ('11111111-1111-4111-8111-000000000008', 'Lavelle Road Courtyard', '18 Lavelle Road, Shanthala Nagar', 'Bengaluru', 12.9708, 77.5993, 12, 95.00, '08:00 - 23:00', array['Covered', 'EV Charging', 'CCTV (Simulated)'], array['car', 'ev'], true)
on conflict (id) do nothing;

-- Populate parking slots with realistic occupancy distribution
do $$
declare
  loc record;
  i integer;
  v_zone text;
  v_type text;
  v_status text;
  v_occ_ratio double precision;
begin
  for loc in select * from public.parking_locations loop
    -- Choose varied availability profiles so green, orange, and red markers appear
    v_occ_ratio := case loc.id::text
      when '11111111-1111-4111-8111-000000000001' then 0.35 -- Good (green)
      when '11111111-1111-4111-8111-000000000002' then 0.78 -- Limited (orange)
      when '11111111-1111-4111-8111-000000000003' then 1.00 -- Full (red)
      when '11111111-1111-4111-8111-000000000004' then 0.25 -- Good (green)
      when '11111111-1111-4111-8111-000000000005' then 0.75 -- Limited (orange)
      when '11111111-1111-4111-8111-000000000006' then 0.40 -- Good (green)
      when '11111111-1111-4111-8111-000000000007' then 0.30 -- Good (green)
      else 1.00 -- Full (red)
    end;

    for i in 1..loc.total_slots loop
      v_zone := case when i <= ceil(loc.total_slots / 2.0) then 'A' else 'B' end;
      v_type := case
        when i % 5 = 0 and 'ev' = any(loc.vehicle_types) then 'ev'
        when i % 4 = 0 and 'motorcycle' = any(loc.vehicle_types) then 'motorcycle'
        when i % 6 = 0 and 'suv' = any(loc.vehicle_types) then 'suv'
        else 'car'
      end;

      if i <= floor(loc.total_slots * v_occ_ratio) then
        v_status := case when i % 5 = 0 then 'reserved' else 'occupied' end;
      else
        v_status := 'available';
      end if;

      insert into public.parking_slots
        (parking_location_id, slot_number, zone, floor, vehicle_type, status, is_simulated)
      values
        (loc.id, v_zone || '-' || lpad(i::text, 2, '0'), v_zone, case when v_zone = 'A' then 1 else 2 end, v_type, v_status, true)
      on conflict (parking_location_id, slot_number) do nothing;
    end loop;
  end loop;
end $$;

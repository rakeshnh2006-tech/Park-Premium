import type {
  Booking,
  ParkingLocation,
  ParkingSlot,
  Payment,
  SensorEvent,
  SlotStatus,
  VehicleType,
} from '../types/parking';

/**
 * DEMONSTRATION DATA ONLY
 * Used exclusively when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not yet
 * configured. Mirrors supabase/seed.sql. All occupancy values are simulated.
 */

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const hoursFromNow = (h: number) => new Date(now + h * 3_600_000).toISOString();

export const DEMO_LOCATIONS: ParkingLocation[] = [
  {
    id: '11111111-1111-4111-8111-000000000001',
    name: 'MG Road Metro Plaza',
    address: '14 Mahatma Gandhi Road, Near Trinity Circle',
    city: 'Bengaluru',
    latitude: 12.9746,
    longitude: 77.6094,
    total_slots: 24,
    hourly_rate: 60,
    operating_hours: '24/7',
    amenities: ['EV Charging', 'CCTV (Simulated)', 'Covered', 'Lift'],
    vehicle_types: ['car', 'ev', 'suv', 'motorcycle'],
    is_active: true,
    created_at: minsAgo(12000),
  },
  {
    id: '11111111-1111-4111-8111-000000000002',
    name: 'Indiranagar 100ft Hub',
    address: '742 100 Feet Road, HAL 2nd Stage',
    city: 'Bengaluru',
    latitude: 12.9719,
    longitude: 77.6412,
    total_slots: 18,
    hourly_rate: 80,
    operating_hours: '06:00 – 23:30',
    amenities: ['EV Charging', 'Covered', 'Valet'],
    vehicle_types: ['car', 'ev', 'motorcycle'],
    is_active: true,
    created_at: minsAgo(10800),
  },
  {
    id: '11111111-1111-4111-8111-000000000003',
    name: 'Church Street Central',
    address: '28 Church Street, Shanthala Nagar',
    city: 'Bengaluru',
    latitude: 12.9752,
    longitude: 77.6042,
    total_slots: 16,
    hourly_rate: 100,
    operating_hours: '07:00 – 01:00',
    amenities: ['CCTV (Simulated)', 'Covered', 'Security'],
    vehicle_types: ['car', 'motorcycle'],
    is_active: true,
    created_at: minsAgo(9600),
  },
  {
    id: '11111111-1111-4111-8111-000000000004',
    name: 'Koramangala Nexus Deck',
    address: '80 Feet Road, 4th Block Koramangala',
    city: 'Bengaluru',
    latitude: 12.9352,
    longitude: 77.6245,
    total_slots: 24,
    hourly_rate: 50,
    operating_hours: '24/7',
    amenities: ['EV Charging', 'Covered', 'Accessible'],
    vehicle_types: ['car', 'ev', 'suv', 'motorcycle'],
    is_active: true,
    created_at: minsAgo(8400),
  },
  {
    id: '11111111-1111-4111-8111-000000000005',
    name: 'UB City Executive Garage',
    address: '24 Vittal Mallya Road, Ashok Nagar',
    city: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.596,
    total_slots: 16,
    hourly_rate: 120,
    operating_hours: '24/7',
    amenities: ['EV Charging', 'Valet', 'Covered', 'Wash'],
    vehicle_types: ['car', 'ev', 'suv'],
    is_active: true,
    created_at: minsAgo(7200),
  },
  {
    id: '11111111-1111-4111-8111-000000000006',
    name: 'Richmond Circle Park',
    address: '65 Richmond Road, Langford Town',
    city: 'Bengaluru',
    latitude: 12.966,
    longitude: 77.601,
    total_slots: 16,
    hourly_rate: 40,
    operating_hours: '06:00 – 22:00',
    amenities: ['Open Air', 'Security'],
    vehicle_types: ['car', 'suv', 'motorcycle'],
    is_active: true,
    created_at: minsAgo(6000),
  },
  {
    id: '11111111-1111-4111-8111-000000000007',
    name: 'Jayanagar 4th Block Lot',
    address: '11th Main Road, 4th Block Jayanagar',
    city: 'Bengaluru',
    latitude: 12.9299,
    longitude: 77.5838,
    total_slots: 16,
    hourly_rate: 35,
    operating_hours: '06:00 – 23:00',
    amenities: ['Covered', 'Accessible'],
    vehicle_types: ['car', 'motorcycle'],
    is_active: true,
    created_at: minsAgo(4800),
  },
  {
    id: '11111111-1111-4111-8111-000000000008',
    name: 'Lavelle Road Courtyard',
    address: '18 Lavelle Road, Shanthala Nagar',
    city: 'Bengaluru',
    latitude: 12.9708,
    longitude: 77.5993,
    total_slots: 12,
    hourly_rate: 95,
    operating_hours: '08:00 – 23:00',
    amenities: ['Covered', 'EV Charging', 'CCTV (Simulated)'],
    vehicle_types: ['car', 'ev'],
    is_active: true,
    created_at: minsAgo(3600),
  },
];

const OCCUPANCY_RATIOS: Record<string, number> = {
  '11111111-1111-4111-8111-000000000001': 0.35, // Good (green)
  '11111111-1111-4111-8111-000000000002': 0.78, // Limited (orange)
  '11111111-1111-4111-8111-000000000003': 1.0,  // Full (red)
  '11111111-1111-4111-8111-000000000004': 0.25, // Good (green)
  '11111111-1111-4111-8111-000000000005': 0.75, // Limited (orange)
  '11111111-1111-4111-8111-000000000006': 0.4,  // Good (green)
  '11111111-1111-4111-8111-000000000007': 0.3,  // Good (green)
  '11111111-1111-4111-8111-000000000008': 1.0,  // Full (red)
};

export function buildSlotsForLocation(location: ParkingLocation, ratio = 0.4): ParkingSlot[] {
  const slots: ParkingSlot[] = [];
  const half = Math.ceil(location.total_slots / 2);

  for (let i = 1; i <= location.total_slots; i++) {
    const zone = i <= half ? 'A' : 'B';
    let vehicle_type: VehicleType = 'car';
    if (i % 5 === 0 && location.vehicle_types.includes('ev')) vehicle_type = 'ev';
    else if (i % 4 === 0 && location.vehicle_types.includes('motorcycle')) vehicle_type = 'motorcycle';
    else if (i % 6 === 0 && location.vehicle_types.includes('suv')) vehicle_type = 'suv';

    let status: SlotStatus = 'available';
    if (i <= Math.floor(location.total_slots * ratio)) {
      status = i % 5 === 0 ? 'reserved' : 'occupied';
    }

    slots.push({
      id: `${location.id.slice(0, 24)}-${String(i).padStart(3, '0')}`,
      parking_location_id: location.id,
      slot_number: `${zone}-${String(i).padStart(2, '0')}`,
      zone,
      floor: zone === 'A' ? 1 : 2,
      vehicle_type,
      status,
      is_simulated: true,
      last_sensor_update: minsAgo(Math.floor(Math.random() * 18) + 1),
      created_at: location.created_at,
    });
  }
  return slots;
}

export const DEMO_SLOTS: ParkingSlot[] = DEMO_LOCATIONS.flatMap((loc) =>
  buildSlotsForLocation(loc, OCCUPANCY_RATIOS[loc.id] ?? 0.4)
);

export const DEMO_BOOKINGS: Booking[] = [
  {
    id: 'demo-bk-1001',
    user_id: 'demo-driver',
    parking_location_id: DEMO_LOCATIONS[0].id,
    parking_slot_id: DEMO_SLOTS.find((s) => s.parking_location_id === DEMO_LOCATIONS[0].id && s.status === 'reserved')?.id ?? DEMO_SLOTS[4].id,
    vehicle_type: 'ev',
    vehicle_plate: 'KA01MJ4820',
    start_time: hoursFromNow(0.5),
    end_time: hoursFromNow(3.5),
    total_amount: 180,
    booking_status: 'confirmed',
    created_at: minsAgo(42),
    parking_locations: {
      id: DEMO_LOCATIONS[0].id,
      name: DEMO_LOCATIONS[0].name,
      address: DEMO_LOCATIONS[0].address,
      city: DEMO_LOCATIONS[0].city,
      hourly_rate: DEMO_LOCATIONS[0].hourly_rate,
    },
    parking_slots: {
      id: DEMO_SLOTS[4].id,
      slot_number: DEMO_SLOTS[4].slot_number,
      zone: DEMO_SLOTS[4].zone,
      floor: DEMO_SLOTS[4].floor,
      vehicle_type: DEMO_SLOTS[4].vehicle_type,
    },
  },
  {
    id: 'demo-bk-1002',
    user_id: 'demo-driver',
    parking_location_id: DEMO_LOCATIONS[3].id,
    parking_slot_id: DEMO_SLOTS.find((s) => s.parking_location_id === DEMO_LOCATIONS[3].id)?.id ?? DEMO_SLOTS[0].id,
    vehicle_type: 'car',
    vehicle_plate: 'KA05NB9104',
    start_time: minsAgo(320),
    end_time: minsAgo(140),
    total_amount: 150,
    booking_status: 'completed',
    created_at: minsAgo(410),
    parking_locations: {
      id: DEMO_LOCATIONS[3].id,
      name: DEMO_LOCATIONS[3].name,
      address: DEMO_LOCATIONS[3].address,
      city: DEMO_LOCATIONS[3].city,
      hourly_rate: DEMO_LOCATIONS[3].hourly_rate,
    },
    parking_slots: {
      id: 'demo-slot-k',
      slot_number: 'A-03',
      zone: 'A',
      floor: 1,
      vehicle_type: 'car',
    },
  },
  {
    id: 'demo-bk-1003',
    user_id: 'demo-other-1',
    parking_location_id: DEMO_LOCATIONS[4].id,
    parking_slot_id: DEMO_SLOTS.find((s) => s.parking_location_id === DEMO_LOCATIONS[4].id)?.id ?? DEMO_SLOTS[0].id,
    vehicle_type: 'suv',
    vehicle_plate: 'KA03EQ7711',
    start_time: minsAgo(25),
    end_time: hoursFromNow(2),
    total_amount: 300,
    booking_status: 'active',
    created_at: minsAgo(90),
    parking_locations: {
      id: DEMO_LOCATIONS[4].id,
      name: DEMO_LOCATIONS[4].name,
      address: DEMO_LOCATIONS[4].address,
      city: DEMO_LOCATIONS[4].city,
      hourly_rate: DEMO_LOCATIONS[4].hourly_rate,
    },
    parking_slots: {
      id: 'demo-slot-ub',
      slot_number: 'A-06',
      zone: 'A',
      floor: 1,
      vehicle_type: 'suv',
    },
  },
  {
    id: 'demo-bk-1004',
    user_id: 'demo-other-2',
    parking_location_id: DEMO_LOCATIONS[1].id,
    parking_slot_id: DEMO_SLOTS.find((s) => s.parking_location_id === DEMO_LOCATIONS[1].id)?.id ?? DEMO_SLOTS[0].id,
    vehicle_type: 'car',
    vehicle_plate: 'KA01AB2234',
    start_time: minsAgo(1500),
    end_time: minsAgo(1320),
    total_amount: 240,
    booking_status: 'completed',
    created_at: minsAgo(1600),
    parking_locations: {
      id: DEMO_LOCATIONS[1].id,
      name: DEMO_LOCATIONS[1].name,
      address: DEMO_LOCATIONS[1].address,
      city: DEMO_LOCATIONS[1].city,
      hourly_rate: DEMO_LOCATIONS[1].hourly_rate,
    },
    parking_slots: {
      id: 'demo-slot-ind',
      slot_number: 'B-11',
      zone: 'B',
      floor: 2,
      vehicle_type: 'car',
    },
  },
];

export const DEMO_PAYMENTS: Payment[] = DEMO_BOOKINGS.map((bk, idx) => ({
  id: `demo-pay-${idx + 1}`,
  booking_id: bk.id,
  user_id: bk.user_id,
  amount: bk.total_amount,
  currency: 'INR',
  payment_method: idx % 2 === 0 ? 'simulated_upi' : 'simulated_card',
  payment_status: bk.booking_status === 'cancelled' ? 'refunded' : 'paid',
  transaction_ref: `PS-DEMO${1042 + idx * 17}`,
  created_at: bk.created_at,
  bookings: {
    id: bk.id,
    parking_location_id: bk.parking_location_id,
    start_time: bk.start_time,
    end_time: bk.end_time,
    booking_status: bk.booking_status,
    parking_locations: bk.parking_locations ? { name: bk.parking_locations.name } : null,
  },
}));

export const DEMO_SENSOR_EVENTS: SensorEvent[] = [
  {
    id: 'evt-1',
    parking_location_id: DEMO_LOCATIONS[0].id,
    parking_slot_id: DEMO_SLOTS[0].id,
    previous_status: 'available',
    new_status: 'occupied',
    source: 'simulated_iot',
    triggered_by: null,
    metadata: { simulated: true, sensor_id: 'SIM-LOOP-01' },
    created_at: minsAgo(3),
    parking_locations: { name: DEMO_LOCATIONS[0].name },
    parking_slots: { slot_number: 'A-01' },
  },
  {
    id: 'evt-2',
    parking_location_id: DEMO_LOCATIONS[1].id,
    parking_slot_id: DEMO_SLOTS[25].id,
    previous_status: 'occupied',
    new_status: 'available',
    source: 'simulated_iot',
    triggered_by: null,
    metadata: { simulated: true, sensor_id: 'SIM-CAM-04' },
    created_at: minsAgo(8),
    parking_locations: { name: DEMO_LOCATIONS[1].name },
    parking_slots: { slot_number: 'A-02' },
  },
  {
    id: 'evt-3',
    parking_location_id: DEMO_LOCATIONS[4].id,
    parking_slot_id: DEMO_SLOTS[80].id,
    previous_status: 'available',
    new_status: 'reserved',
    source: 'booking_system',
    triggered_by: null,
    metadata: { simulated: true, booking_id: 'demo-bk-1003' },
    created_at: minsAgo(25),
    parking_locations: { name: DEMO_LOCATIONS[4].name },
    parking_slots: { slot_number: 'A-06' },
  },
];

// Clearly labelled demonstration trend series for Admin Analytics
export const DEMO_OCCUPANCY_TREND = [
  { time: '06:00', occupancy: 22, available: 111 },
  { time: '08:00', occupancy: 48, available: 74 },
  { time: '10:00', occupancy: 74, available: 37 },
  { time: '12:00', occupancy: 81, available: 27 },
  { time: '14:00', occupancy: 69, available: 44 },
  { time: '16:00', occupancy: 76, available: 34 },
  { time: '18:00', occupancy: 89, available: 16 },
  { time: '20:00', occupancy: 72, available: 40 },
  { time: '22:00', occupancy: 41, available: 84 },
];

export const DEMO_REVENUE_TREND = [
  { day: 'Mon', revenue: 14200, bookings: 68 },
  { day: 'Tue', revenue: 16800, bookings: 81 },
  { day: 'Wed', revenue: 15900, bookings: 75 },
  { day: 'Thu', revenue: 19400, bookings: 94 },
  { day: 'Fri', revenue: 24800, bookings: 118 },
  { day: 'Sat', revenue: 28600, bookings: 136 },
  { day: 'Sun', revenue: 21300, bookings: 102 },
];

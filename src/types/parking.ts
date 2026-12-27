export type SlotStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';
export type VehicleType = 'car' | 'ev' | 'suv' | 'motorcycle';
export type BookingStatus = 'pending' | 'confirmed' | 'active' | 'completed' | 'cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'failed';
export type UserRole = 'driver' | 'admin';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  role: UserRole;
  default_vehicle_type: VehicleType;
  default_vehicle_plate: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ParkingLocation {
  id: string;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  total_slots: number;
  hourly_rate: number;
  operating_hours: string;
  amenities: string[];
  vehicle_types: VehicleType[];
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface ParkingSlot {
  id: string;
  parking_location_id: string;
  slot_number: string;
  zone: string;
  floor: number;
  vehicle_type: VehicleType;
  status: SlotStatus;
  is_simulated: boolean;
  last_sensor_update: string;
  created_at: string;
}

export interface ParkingLocationWithStats extends ParkingLocation {
  available_slots: number;
  occupied_slots: number;
  reserved_slots: number;
  maintenance_slots: number;
  occupancy_rate: number; // 0..100
  availability_level: 'good' | 'limited' | 'full';
  distance_km: number | null;
  slots: ParkingSlot[];
}

export interface Booking {
  id: string;
  user_id: string;
  parking_location_id: string;
  parking_slot_id: string;
  vehicle_type: VehicleType;
  vehicle_plate: string | null;
  start_time: string;
  end_time: string;
  total_amount: number;
  booking_status: BookingStatus;
  created_at: string;
  updated_at?: string;
  parking_locations?: Pick<ParkingLocation, 'id' | 'name' | 'address' | 'city' | 'hourly_rate'> | null;
  parking_slots?: Pick<ParkingSlot, 'id' | 'slot_number' | 'zone' | 'floor' | 'vehicle_type'> | null;
}

export interface Payment {
  id: string;
  booking_id: string;
  user_id: string;
  amount: number;
  currency: string;
  payment_method: string;
  payment_status: PaymentStatus;
  transaction_ref: string;
  created_at: string;
  bookings?: Pick<Booking, 'id' | 'parking_location_id' | 'start_time' | 'end_time' | 'booking_status'> & {
    parking_locations?: Pick<ParkingLocation, 'name'> | null;
  } | null;
}

export interface SensorEvent {
  id: string;
  parking_location_id: string;
  parking_slot_id: string;
  previous_status: string | null;
  new_status: SlotStatus;
  source: 'simulated_iot' | 'booking_system' | 'admin_override';
  triggered_by: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  parking_locations?: { name: string } | null;
  parking_slots?: { slot_number: string } | null;
}

export type AvailabilityFilter = 'all' | 'good' | 'limited' | 'available_only';
export type PriceFilter = 'all' | 'under_50' | '50_to_100' | 'over_100';
export type SortOption = 'availability' | 'nearest' | 'price_asc' | 'price_desc';

export interface LatLng {
  lat: number;
  lng: number;
}

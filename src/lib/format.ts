import type { ParkingLocation, ParkingLocationWithStats, ParkingSlot } from '../types/parking';

export const CURRENCY_SYMBOL = '₹';
export const CURRENCY_CODE = 'INR';

export function formatCurrency(amount: number, showDecimals = false): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `${CURRENCY_SYMBOL}${num.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

export function formatDistance(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

/** Haversine great-circle distance in kilometers */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function getAvailabilityLevel(
  availableSlots: number,
  totalSlots: number
): 'good' | 'limited' | 'full' {
  if (totalSlots <= 0 || availableSlots <= 0) return 'full';
  const ratio = availableSlots / totalSlots;
  if (ratio <= 0.35) return 'limited';
  return 'good';
}

export function enrichLocation(
  location: ParkingLocation,
  slots: ParkingSlot[],
  userCoords: { lat: number; lng: number } | null
): ParkingLocationWithStats {
  const locSlots = slots
    .filter((s) => s.parking_location_id === location.id)
    .sort((a, b) => a.slot_number.localeCompare(b.slot_number, undefined, { numeric: true }));

  const total = locSlots.length > 0 ? locSlots.length : location.total_slots;
  const available = locSlots.filter((s) => s.status === 'available').length;
  const occupied = locSlots.filter((s) => s.status === 'occupied').length;
  const reserved = locSlots.filter((s) => s.status === 'reserved').length;
  const maintenance = locSlots.filter((s) => s.status === 'maintenance').length;
  const occupancyRate = total > 0 ? Math.round(((occupied + reserved) / total) * 100) : 0;

  return {
    ...location,
    total_slots: total,
    available_slots: available,
    occupied_slots: occupied,
    reserved_slots: reserved,
    maintenance_slots: maintenance,
    occupancy_rate: occupancyRate,
    availability_level: getAvailabilityLevel(available, total),
    distance_km: userCoords
      ? calculateDistanceKm(userCoords.lat, userCoords.lng, location.latitude, location.longitude)
      : null,
    slots: locSlots,
  };
}

export function calculateEstimatedPrice(
  hourlyRate: number,
  startIso: string,
  endIso: string
): { hours: number; billableHours: number; amount: number; valid: boolean } {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return { hours: 0, billableHours: 0, amount: 0, valid: false };
  }
  const rawHours = (end - start) / 3600000;
  // Matches PostgreSQL create_booking_atomic: ceil to 30-min blocks, minimum 1 hr
  const billableHours = Math.max(1, Math.ceil(rawHours * 2) / 2);
  return {
    hours: rawHours,
    billableHours,
    amount: Math.round(billableHours * hourlyRate * 100) / 100,
    valid: true,
  };
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return formatShortDate(iso);
}

export function toLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalTimeInput(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const VEHICLE_TYPE_LABELS: Record<string, string> = {
  car: 'Sedan / Hatch',
  ev: 'Electric (EV)',
  suv: 'SUV / Large',
  motorcycle: 'Two-Wheeler',
};

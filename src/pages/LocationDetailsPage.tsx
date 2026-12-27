import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  Navigation,
  Radio,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { AvailabilityBadge } from '../components/ui/Badge';
import { useParking } from '../context/ParkingContext';
import {
  formatCurrency,
  formatDistance,
  formatTimeAgo,
  VEHICLE_TYPE_LABELS,
} from '../lib/format';

interface LocationDetailsPageProps {
  onBookLocation: (locationId: string, slotId?: string) => void;
}

export const LocationDetailsPage: React.FC<LocationDetailsPageProps> = ({
  onBookLocation,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locations, loading, isDemoMode } = useParking();
  const [zoneFilter, setZoneFilter] = useState<string>('all');

  const location = useMemo(() => locations.find((l) => l.id === id) ?? null, [locations, id]);

  const zones = useMemo(() => {
    if (!location) return [];
    return Array.from(new Set(location.slots.map((s) => s.zone))).sort();
  }, [location]);

  const visibleSlots = useMemo(() => {
    if (!location) return [];
    return zoneFilter === 'all'
      ? location.slots
      : location.slots.filter((s) => s.zone === zoneFilter);
  }, [location, zoneFilter]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 lg:px-6">
        <div className="skeleton-shimmer h-6 w-32 rounded-md" />
        <div className="skeleton-shimmer mt-4 h-36 w-full rounded-2xl" />
        <div className="skeleton-shimmer mt-6 h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!location) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-[#171717]">Parking location not found</h1>
        <p className="mt-2 text-sm text-[#737373]">
          It may have been removed or marked inactive by an administrator.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[#171717] px-5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to map
        </Link>
      </div>
    );
  }

  const distanceText = formatDistance(location.distance_km);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 lg:px-6 lg:py-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#737373] transition-colors hover:text-[#171717]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to map
      </button>

      {/* Hero summary card */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <AvailabilityBadge level={location.availability_level} />
              <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-[#737373]">
                <Radio className="h-3 w-3 text-[#FF7900]" />
                {isDemoMode ? 'Simulated demo sensors' : 'Simulated IoT occupancy'}
              </span>
              {distanceText && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#171717]">
                  <Navigation className="h-3 w-3 text-[#FF7900]" />
                  {distanceText} away
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-[#171717] sm:text-3xl">
              {location.name}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#737373]">
              <MapPin className="h-4 w-4 shrink-0" />
              {location.address}, {location.city}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {location.amenities.map((amenity) => (
                <span
                  key={amenity}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-[#F7F7F8] px-2.5 py-1 text-xs font-medium text-[#171717]"
                >
                  {amenity.toLowerCase().includes('ev') ? (
                    <Zap className="h-3.5 w-3.5 text-[#16A34A]" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#737373]" />
                  )}
                  {amenity}
                </span>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-neutral-200 bg-[#F7F7F8] p-4 lg:w-64">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-[#737373]">Hourly rate</span>
              <span className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                {formatCurrency(location.hourly_rate)}
                <span className="text-xs font-normal text-[#737373]">/hr</span>
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-neutral-200 pt-2.5 text-xs">
              <span className="text-[#737373]">Operating hours</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#171717]">
                <Clock className="h-3.5 w-3.5 text-[#737373]" />
                {location.operating_hours}
              </span>
            </div>
            <button
              type="button"
              disabled={location.available_slots === 0}
              onClick={() => onBookLocation(location.id)}
              className="mt-1 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FF7900] text-sm font-semibold text-white transition-colors hover:bg-[#e56c00] disabled:cursor-not-allowed disabled:bg-neutral-300"
            >
              {location.available_slots === 0 ? 'Fully Occupied' : 'Book a Bay'}
              {location.available_slots > 0 && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Availability metrics strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-neutral-100 pt-5 sm:grid-cols-4">
          <div className="rounded-xl bg-[#F7F7F8] p-3.5">
            <p className="text-xs text-[#737373]">Total bays</p>
            <p className="mt-1 text-xl font-bold text-[#171717]">{location.total_slots}</p>
          </div>
          <div className="rounded-xl bg-green-50/70 p-3.5">
            <p className="text-xs text-green-700">Available</p>
            <p className="mt-1 text-xl font-bold text-green-800">{location.available_slots}</p>
          </div>
          <div className="rounded-xl bg-red-50/70 p-3.5">
            <p className="text-xs text-red-700">Occupied</p>
            <p className="mt-1 text-xl font-bold text-red-800">{location.occupied_slots}</p>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-3.5">
            <p className="text-xs text-amber-800">Reserved</p>
            <p className="mt-1 text-xl font-bold text-amber-900">{location.reserved_slots}</p>
          </div>
        </div>
      </div>

      {/* Live Bay Grid */}
      <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#171717]">
              Parking bay map
            </h2>
            <p className="mt-0.5 text-xs text-[#737373]">
              Click any green open bay to launch a reservation immediately.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoneFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                zoneFilter === 'all'
                  ? 'bg-[#171717] text-white'
                  : 'border border-neutral-200 text-[#737373] hover:text-[#171717]'
              }`}
            >
              All zones
            </button>
            {zones.map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  zoneFilter === z
                    ? 'bg-[#171717] text-white'
                    : 'border border-neutral-200 text-[#737373] hover:text-[#171717]'
                }`}
              >
                Zone {z}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
          {visibleSlots.map((slot) => {
            const isOpen = slot.status === 'available';
            return (
              <button
                key={slot.id}
                type="button"
                disabled={!isOpen}
                onClick={() => onBookLocation(location.id, slot.id)}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                  isOpen
                    ? 'border-green-200 bg-white hover:border-[#16A34A] hover:bg-green-50/50 hover:shadow-xs'
                    : slot.status === 'reserved'
                    ? 'cursor-not-allowed border-amber-200 bg-amber-50/60'
                    : slot.status === 'occupied'
                    ? 'cursor-not-allowed border-red-200 bg-red-50/50 opacity-80'
                    : 'cursor-not-allowed border-neutral-200 bg-neutral-100 opacity-75'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-sm font-bold text-[#171717]">{slot.slot_number}</span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      slot.status === 'available'
                        ? 'bg-[#16A34A]'
                        : slot.status === 'reserved'
                        ? 'bg-[#F59E0B]'
                        : slot.status === 'occupied'
                        ? 'bg-[#DC2626]'
                        : 'bg-neutral-400'
                    }`}
                  />
                </div>
                <span className="mt-1 text-[11px] font-medium capitalize text-[#737373]">
                  {VEHICLE_TYPE_LABELS[slot.vehicle_type] ?? slot.vehicle_type}
                </span>
                <span className="mt-0.5 text-[10px] capitalize text-neutral-500">
                  {slot.status} · {formatTimeAgo(slot.last_sensor_update)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

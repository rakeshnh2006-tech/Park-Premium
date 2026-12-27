import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, MapPin, Navigation, ShieldCheck, X, Zap } from 'lucide-react';
import { formatCurrency, formatDistance } from '../../lib/format';
import type { ParkingLocationWithStats } from '../../types/parking';
import { AvailabilityBadge } from '../ui/Badge';

interface ParkingInfoPanelProps {
  location: ParkingLocationWithStats;
  onClose: () => void;
  onViewDetails: () => void;
  onBookNow: () => void;
}

/**
 * Floating map info card on desktop, sleek bottom sheet on mobile.
 */
export const ParkingInfoPanel: React.FC<ParkingInfoPanelProps> = ({
  location,
  onClose,
  onViewDetails,
  onBookNow,
}) => {
  const distanceText = formatDistance(location.distance_km);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute right-3 bottom-3 left-3 z-[600] rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xl sm:right-auto sm:bottom-5 sm:left-4 sm:w-[360px]"
    >
      {/* Mobile drag indicator */}
      <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-neutral-200 sm:hidden" />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <AvailabilityBadge level={location.availability_level} compact />
            {distanceText && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#737373]">
                <Navigation className="h-3 w-3 text-[#FF7900]" />
                {distanceText} away
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate text-[16px] font-bold tracking-[-0.02em] text-[#171717]">
            {location.name}
          </h3>
          <p className="mt-0.5 flex items-start gap-1 text-xs text-[#737373]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{location.address}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#171717]"
          aria-label="Close parking preview"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl bg-[#F7F7F8] p-2.5">
        <div>
          <p className="text-[10.5px] font-medium text-[#737373]">Available</p>
          <p className="mt-0.5 text-sm font-bold text-[#171717]">
            {location.available_slots}
            <span className="text-xs font-normal text-[#737373]">/{location.total_slots}</span>
          </p>
        </div>
        <div className="border-x border-neutral-200 px-2.5">
          <p className="text-[10.5px] font-medium text-[#737373]">Rate</p>
          <p className="mt-0.5 text-sm font-bold text-[#171717]">
            {formatCurrency(location.hourly_rate)}
            <span className="text-xs font-normal text-[#737373]">/hr</span>
          </p>
        </div>
        <div className="pl-1">
          <p className="text-[10.5px] font-medium text-[#737373]">Hours</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-semibold text-[#171717]">
            <Clock className="h-3 w-3 shrink-0 text-[#737373]" />
            <span className="truncate">{location.operating_hours}</span>
          </p>
        </div>
      </div>

      {location.amenities.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {location.amenities.slice(0, 4).map((amenity) => (
            <span
              key={amenity}
              className="inline-flex items-center gap-1 rounded-md border border-neutral-200/80 bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-600"
            >
              {amenity.toLowerCase().includes('ev') ? (
                <Zap className="h-2.5 w-2.5 text-[#16A34A]" />
              ) : (
                <ShieldCheck className="h-2.5 w-2.5 text-[#737373]" />
              )}
              {amenity}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onViewDetails}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#171717] transition-colors hover:bg-neutral-50"
        >
          View Details
        </button>
        <button
          type="button"
          disabled={location.available_slots === 0}
          onClick={onBookNow}
          className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors ${
            location.available_slots === 0
              ? 'cursor-not-allowed bg-neutral-100 text-neutral-400'
              : 'bg-[#FF7900] text-white hover:bg-[#e56c00]'
          }`}
        >
          {location.available_slots === 0 ? 'Fully Occupied' : 'Book Parking'}
          {location.available_slots > 0 && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    </motion.div>
  );
};

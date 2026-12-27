import React, { useEffect, useRef } from 'react';
import { ArrowRight, Clock, MapPin, Navigation } from 'lucide-react';
import { formatCurrency, formatDistance } from '../../lib/format';
import type { ParkingLocationWithStats } from '../../types/parking';
import { AvailabilityBadge } from '../ui/Badge';

interface ParkingCardProps {
  location: ParkingLocationWithStats;
  selected: boolean;
  onSelect: () => void;
  onViewDetails: () => void;
  onBookNow: () => void;
}

export const ParkingCard: React.FC<ParkingCardProps> = ({
  location,
  selected,
  onSelect,
  onViewDetails,
  onBookNow,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selected]);

  const distanceText = formatDistance(location.distance_km);
  const availRatio =
    location.total_slots > 0
      ? Math.round((location.available_slots / location.total_slots) * 100)
      : 0;

  const barColor =
    location.availability_level === 'good'
      ? 'bg-[#16A34A]'
      : location.availability_level === 'limited'
      ? 'bg-[#FF7900]'
      : 'bg-[#DC2626]';

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group cursor-pointer rounded-xl border bg-white p-3.5 transition-all duration-150 ${
        selected
          ? 'border-[#171717] shadow-md ring-1 ring-[#171717]/10'
          : 'border-neutral-200/90 hover:border-neutral-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[#171717]">
            {location.name}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#737373]">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{location.address}</span>
          </p>
        </div>
        <AvailabilityBadge level={location.availability_level} compact />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-[#171717]">
              {location.available_slots}{' '}
              <span className="font-normal text-[#737373]">
                / {location.total_slots} free
              </span>
            </span>
            <span className="flex items-center gap-2 text-[11px] text-[#737373]">
              {distanceText && (
                <span className="inline-flex items-center gap-0.5 font-medium text-[#171717]">
                  <Navigation className="h-2.5 w-2.5 text-[#FF7900]" />
                  {distanceText}
                </span>
              )}
              <span className="inline-flex items-center gap-0.5">
                <Clock className="h-2.5 w-2.5" />
                {location.operating_hours}
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${Math.max(location.available_slots > 0 ? 6 : 0, availRatio)}%` }}
            />
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span className="text-[15px] font-bold tracking-[-0.02em] text-[#171717]">
            {formatCurrency(location.hourly_rate)}
          </span>
          <span className="text-[11px] text-[#737373]">/hr</span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-neutral-100 pt-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails();
          }}
          className="inline-flex h-8 flex-1 items-center justify-center rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-[#171717] transition-colors hover:bg-neutral-50"
        >
          View details
        </button>
        <button
          type="button"
          disabled={location.available_slots === 0}
          onClick={(e) => {
            e.stopPropagation();
            onBookNow();
          }}
          className={`inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors ${
            location.available_slots === 0
              ? 'cursor-not-allowed bg-neutral-100 text-neutral-400'
              : 'bg-[#FF7900] text-white hover:bg-[#e56c00]'
          }`}
        >
          {location.available_slots === 0 ? 'Full' : 'Book now'}
          {location.available_slots > 0 && <ArrowRight className="h-3 w-3" />}
        </button>
      </div>
    </div>
  );
};

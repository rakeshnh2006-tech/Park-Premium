import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { AvailabilityFilter, PriceFilter, SortOption } from '../../types/parking';

interface FilterBarProps {
  availability: AvailabilityFilter;
  onAvailabilityChange: (v: AvailabilityFilter) => void;
  price: PriceFilter;
  onPriceChange: (v: PriceFilter) => void;
  sortBy: SortOption;
  onSortChange: (v: SortOption) => void;
  hasUserCoords: boolean;
  onClearAll: () => void;
  hasActiveFilters: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  availability,
  onAvailabilityChange,
  price,
  onPriceChange,
  sortBy,
  onSortChange,
  hasUserCoords,
  onClearAll,
  hasActiveFilters,
}) => {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'available_only', label: 'Open now' },
            { id: 'good', label: 'High availability' },
            { id: 'limited', label: 'Limited' },
          ] as { id: AvailabilityFilter; label: string }[]
        ).map((chip) => {
          const active = availability === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onAvailabilityChange(chip.id)}
              className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                active
                  ? 'bg-[#171717] text-white'
                  : 'border border-neutral-200 bg-white text-[#737373] hover:border-neutral-300 hover:text-[#171717]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <SlidersHorizontal className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]" />
          <select
            aria-label="Filter by hourly price"
            value={price}
            onChange={(e) => onPriceChange(e.target.value as PriceFilter)}
            className="h-8 w-full appearance-none rounded-lg border border-neutral-200 bg-white pr-6 pl-8 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
          >
            <option value="all">Any price</option>
            <option value="under_50">Under ₹50/hr</option>
            <option value="50_to_100">₹50 – ₹100/hr</option>
            <option value="over_100">Over ₹100/hr</option>
          </select>
        </div>

        <select
          aria-label="Sort parking locations"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          className="h-8 flex-1 appearance-none rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
        >
          <option value="availability">Most available</option>
          {hasUserCoords && <option value="nearest">Nearest to me</option>}
          <option value="price_asc">Lowest price</option>
          <option value="price_desc">Highest price</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2 text-[11px] font-medium text-[#737373] hover:bg-neutral-50 hover:text-[#171717]"
            title="Clear all filters"
          >
            <RotateCcw className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>
    </div>
  );
};

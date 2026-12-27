import React from 'react';

export const ParkingCardSkeleton: React.FC = () => (
  <div className="rounded-xl border border-neutral-200/80 bg-white p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 space-y-2">
        <div className="skeleton-shimmer h-4 w-3/5 rounded-md" />
        <div className="skeleton-shimmer h-3 w-4/5 rounded-md" />
      </div>
      <div className="skeleton-shimmer h-5 w-16 rounded-full" />
    </div>
    <div className="mt-3.5 flex items-center justify-between">
      <div className="skeleton-shimmer h-4 w-24 rounded-md" />
      <div className="skeleton-shimmer h-4 w-16 rounded-md" />
    </div>
    <div className="mt-3.5 flex gap-2 border-t border-neutral-100 pt-3">
      <div className="skeleton-shimmer h-8 flex-1 rounded-lg" />
      <div className="skeleton-shimmer h-8 flex-1 rounded-lg" />
    </div>
  </div>
);

export const KpiCardSkeleton: React.FC = () => (
  <div className="rounded-xl border border-neutral-200 bg-white p-5">
    <div className="skeleton-shimmer h-3 w-24 rounded-md" />
    <div className="skeleton-shimmer mt-3 h-7 w-20 rounded-md" />
    <div className="skeleton-shimmer mt-2 h-3 w-32 rounded-md" />
  </div>
);

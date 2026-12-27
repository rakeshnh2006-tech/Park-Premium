import React from 'react';

interface AvailabilityBadgeProps {
  level: 'good' | 'limited' | 'full';
  compact?: boolean;
}

const LEVEL_STYLES = {
  good: {
    bg: 'bg-green-50 text-green-700 ring-green-600/20',
    dot: 'bg-[#16A34A]',
    label: 'Available',
  },
  limited: {
    bg: 'bg-amber-50 text-amber-800 ring-amber-500/25',
    dot: 'bg-[#F59E0B]',
    label: 'Limited',
  },
  full: {
    bg: 'bg-red-50 text-red-700 ring-red-600/20',
    dot: 'bg-[#DC2626]',
    label: 'Full',
  },
};

export const AvailabilityBadge: React.FC<AvailabilityBadgeProps> = ({ level, compact = false }) => {
  const style = LEVEL_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${style.bg} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
};

interface StatusPillProps {
  status: string;
}

const STATUS_MAP: Record<string, string> = {
  confirmed: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  active: 'bg-green-50 text-green-700 ring-green-600/20',
  completed: 'bg-neutral-100 text-neutral-700 ring-neutral-500/20',
  cancelled: 'bg-red-50 text-red-700 ring-red-600/20',
  pending: 'bg-amber-50 text-amber-800 ring-amber-500/25',
  paid: 'bg-green-50 text-green-700 ring-green-600/20',
  refunded: 'bg-neutral-100 text-neutral-600 ring-neutral-500/20',
  failed: 'bg-red-50 text-red-700 ring-red-600/20',
  available: 'bg-green-50 text-green-700 ring-green-600/20',
  occupied: 'bg-red-50 text-red-700 ring-red-600/20',
  reserved: 'bg-amber-50 text-amber-800 ring-amber-500/25',
  maintenance: 'bg-neutral-100 text-neutral-600 ring-neutral-500/20',
};

export const StatusPill: React.FC<StatusPillProps> = ({ status }) => {
  const cls = STATUS_MAP[status] ?? 'bg-neutral-100 text-neutral-700 ring-neutral-500/20';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${cls}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
};
